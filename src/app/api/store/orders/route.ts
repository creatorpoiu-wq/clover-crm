import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/utils/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import type { StoreOrderItem, StoreOrderRecord } from "@/lib/store-utils";

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

/**
 * GET /api/store/orders — Authenticated photographer fetches their Print Store orders.
 * Reads from Store_Orders if present, and also surfaces Print Store orders logged via Inquiries/Invoices.
 */
export async function GET() {
  try {
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const orders: StoreOrderRecord[] = [];

    // 1. Try dedicated Store_Orders table if migrated
    try {
      const { data: tableOrders, error } = await supabase
        .from("Store_Orders")
        .select("*")
        .eq("user_id", user.id)
        .order("Created_At", { ascending: false });

      if (!error && Array.isArray(tableOrders)) {
        tableOrders.forEach((row: any) => {
          orders.push({
            orderId: `ORD-${row.Order_ID}`,
            source: "table",
            gallerySlug: row.Gallery_Slug || null,
            galleryTitle: row.Gallery_Title || null,
            clientName: row.Client_Name || "Client",
            clientEmail: row.Client_Email || "",
            shippingAddress: row.Shipping_Address || "",
            notes: row.Notes || "",
            status: row.Status || "Pending",
            trackingNumber: row.Tracking_Number || "",
            totalAmount: Number(row.Total_Amount) || 0,
            items: Array.isArray(row.Items) ? row.Items : [],
            createdAt: row.Created_At || new Date().toISOString(),
          });
        });
      }
    } catch {
      // Fallback handled below
    }

    // 2. Also read Print Store orders stored on Inquiries (works out of the box with zero migration)
    const { data: inquiryOrders } = await supabase
      .from("Inquiries")
      .select("Inquiry_ID, Pipeline_Stage, Questionnaire_Data, Created_At, Contacts(Name, Email)")
      .eq("user_id", user.id)
      .eq("Service_Type", "Print Store Order")
      .order("Created_At", { ascending: false });

    (inquiryOrders || []).forEach((inq: any) => {
      const qd = inq.Questionnaire_Data || {};
      const orderMeta = qd._store_order;
      if (!orderMeta) return;
      const contact = Array.isArray(inq.Contacts) ? inq.Contacts[0] : inq.Contacts;
      const orderKey = `INQ-${inq.Inquiry_ID}`;
      if (orders.some((o) => o.orderId === orderMeta.tableOrderId)) return;

      orders.push({
        orderId: orderKey,
        source: "invoice",
        gallerySlug: orderMeta.gallerySlug || null,
        galleryTitle: orderMeta.galleryTitle || null,
        clientName: orderMeta.clientName || contact?.Name || "Client",
        clientEmail: orderMeta.clientEmail || contact?.Email || "",
        shippingAddress: orderMeta.shippingAddress || "",
        notes: orderMeta.notes || "",
        status: orderMeta.status || "Pending",
        trackingNumber: orderMeta.trackingNumber || "",
        totalAmount: Number(orderMeta.totalAmount) || 0,
        items: Array.isArray(orderMeta.items) ? orderMeta.items : [],
        createdAt: orderMeta.createdAt || inq.Created_At || new Date().toISOString(),
      });
    });

    orders.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json({ success: true, orders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to load orders" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/store/orders — Public client checkout from /gallery/[slug]/store.
 * Resolves photographer securely via gallerySlug, creates Contact + Inquiry + Invoice,
 * optionally saves to Store_Orders, and notifies the photographer.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      gallerySlug,
      clientName,
      clientEmail,
      shippingAddress,
      notes,
      items,
    } = body as {
      gallerySlug?: string;
      clientName?: string;
      clientEmail?: string;
      shippingAddress?: string;
      notes?: string;
      items?: StoreOrderItem[];
    };

    if (!gallerySlug || !clientName?.trim() || !clientEmail?.trim() || !shippingAddress?.trim()) {
      return NextResponse.json(
        { success: false, error: "Please fill in your name, email, and shipping address." },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Your cart is empty." },
        { status: 400 }
      );
    }

    const supabase = getServiceClient();

    // 1. Resolve gallery & studio owner
    const { data: gallery } = await supabase
      .from("Galleries")
      .select("Gallery_ID, User_ID, Title, Client_Name, Slug")
      .eq("Slug", gallerySlug)
      .single();

    if (!gallery || !gallery.User_ID) {
      return NextResponse.json(
        { success: false, error: "Gallery storefront not found." },
        { status: 404 }
      );
    }

    const userId = gallery.User_ID;
    const totalAmount = items.reduce(
      (sum, item) =>
        sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Number(item.quantity) || 1),
      0
    );

    // 2. Find or create Contact
    const normalizedEmail = clientEmail.trim().toLowerCase();
    let contactId: number | null = null;
    const { data: existingContact } = await supabase
      .from("Contacts")
      .select("Contact_ID")
      .eq("user_id", userId)
      .eq("Email", normalizedEmail)
      .maybeSingle();

    if (existingContact) {
      contactId = existingContact.Contact_ID;
    } else {
      const { data: createdContact } = await supabase
        .from("Contacts")
        .insert({
          user_id: userId,
          Name: clientName.trim(),
          Email: normalizedEmail,
          Address: shippingAddress.trim(),
          Lead_Source: `Print Store: ${gallery.Client_Name || gallery.Title}`,
        })
        .select("Contact_ID")
        .single();
      if (createdContact) contactId = createdContact.Contact_ID;
    }

    // 3. Try dedicated Store_Orders table if present
    let tableOrderId: string | null = null;
    try {
      const { data: insertedOrder, error: tableErr } = await supabase
        .from("Store_Orders")
        .insert({
          user_id: userId,
          Gallery_ID: gallery.Gallery_ID,
          Gallery_Slug: gallery.Slug,
          Gallery_Title: gallery.Client_Name || gallery.Title,
          Contact_ID: contactId,
          Client_Name: clientName.trim(),
          Client_Email: normalizedEmail,
          Shipping_Address: shippingAddress.trim(),
          Notes: notes?.trim() || null,
          Items: items,
          Total_Amount: totalAmount,
          Status: "Pending",
        })
        .select("Order_ID")
        .single();
      if (!tableErr && insertedOrder?.Order_ID) {
        tableOrderId = `ORD-${insertedOrder.Order_ID}`;
      }
    } catch {
      // Fallback below handles persistence seamlessly
    }

    // 4. Create Inquiry + Invoice so Print Store orders appear in Finance & CRM immediately
    const orderPayload = {
      tableOrderId,
      gallerySlug: gallery.Slug,
      galleryTitle: gallery.Client_Name || gallery.Title,
      clientName: clientName.trim(),
      clientEmail: normalizedEmail,
      shippingAddress: shippingAddress.trim(),
      notes: notes?.trim() || "",
      status: "Pending",
      trackingNumber: "",
      totalAmount,
      items,
      createdAt: new Date().toISOString(),
    };

    let orderReference = tableOrderId || `PRINT-${Date.now().toString().slice(-6)}`;

    if (contactId) {
      const { data: inq } = await supabase
        .from("Inquiries")
        .insert({
          user_id: userId,
          Contact_ID: contactId,
          Service_Type: "Print Store Order",
          Pipeline_Stage: "Booked",
          Total_Value: totalAmount,
          Questionnaire_Data: {
            _store_order: orderPayload,
            "Gallery": gallery.Client_Name || gallery.Title,
            "Shipping Address": shippingAddress.trim(),
            "Items": items
              .map(
                (i) =>
                  `${i.quantity}× ${i.productName} (${i.variantLabel})${
                    i.photoFileName ? ` — ${i.photoFileName}` : ""
                  }`
              )
              .join("; "),
          },
        })
        .select("Inquiry_ID")
        .single();

      if (inq?.Inquiry_ID) {
        if (!tableOrderId) orderReference = `INQ-${inq.Inquiry_ID}`;
        const today = new Date().toISOString().split("T")[0];
        await supabase.from("Invoices").insert({
          user_id: userId,
          Inquiry_ID: inq.Inquiry_ID,
          Issue_Date: today,
          Due_Date: today,
          Status: "Sent",
          Total_Amount: totalAmount,
        });

        await supabase.from("Communications").insert({
          user_id: userId,
          Inquiry_ID: inq.Inquiry_ID,
          Last_Contact_By: "Client",
          Last_Contact_Date: new Date().toISOString(),
          Message: `New Print Store Order (${orderReference}) from ${clientName.trim()} — $${totalAmount.toFixed(
            2
          )}\n\nItems:\n${items
            .map(
              (i) =>
                `• ${i.quantity}× ${i.productName} (${i.variantLabel}) — $${(
                  i.unitPrice * i.quantity
                ).toFixed(2)}`
            )
            .join("\n")}\n\nShip to: ${shippingAddress.trim()}`,
        });
      }
    }

    // 5. Notify photographer in CRM
    try {
      await supabase.from("Notifications").insert({
        user_id: userId,
        Title: `New Print Store Order ($${totalAmount.toFixed(2)})`,
        Message: `${clientName.trim()} ordered ${items.length} print item${
          items.length === 1 ? "" : "s"
        } from ${gallery.Client_Name || gallery.Title}.`,
        Link: "/dashboard/store",
        Is_Read: false,
      });
    } catch {
      // Best-effort notification
    }

    return NextResponse.json({
      success: true,
      orderId: orderReference,
      totalAmount,
    });
  } catch (err: any) {
    console.error("Print Store Order POST error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to place order" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/store/orders — Update order fulfillment status or tracking number.
 */
export async function PUT(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { orderId, status, trackingNumber } = await req.json();
    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Missing orderId" },
        { status: 400 }
      );
    }

    if (String(orderId).startsWith("ORD-")) {
      const numericId = Number(String(orderId).replace("ORD-", ""));
      const { error } = await supabase
        .from("Store_Orders")
        .update({
          Status: status,
          Tracking_Number: trackingNumber ?? null,
          Updated_At: new Date().toISOString(),
        })
        .eq("Order_ID", numericId)
        .eq("user_id", user.id);
      if (error) throw error;
    } else if (String(orderId).startsWith("INQ-")) {
      const inquiryId = Number(String(orderId).replace("INQ-", ""));
      const { data: inq } = await supabase
        .from("Inquiries")
        .select("Questionnaire_Data")
        .eq("Inquiry_ID", inquiryId)
        .eq("user_id", user.id)
        .single();

      const nextData = {
        ...(inq?.Questionnaire_Data || {}),
        _store_order: {
          ...(inq?.Questionnaire_Data?._store_order || {}),
          status,
          trackingNumber: trackingNumber ?? "",
        },
      };

      const { error } = await supabase
        .from("Inquiries")
        .update({ Questionnaire_Data: nextData })
        .eq("Inquiry_ID", inquiryId)
        .eq("user_id", user.id);
      if (error) throw error;

      // Sync linked invoice status when order is marked Paid/Shipped/Delivered
      if (status === "Paid" || status === "Shipped" || status === "Delivered") {
        await supabase
          .from("Invoices")
          .update({ Status: "Paid" })
          .eq("Inquiry_ID", inquiryId)
          .eq("user_id", user.id);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update order" },
      { status: 500 }
    );
  }
}
