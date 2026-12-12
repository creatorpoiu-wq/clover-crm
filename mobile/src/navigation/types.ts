import { NavigatorScreenParams } from '@react-navigation/native';
import { InquiryItem } from '../types';

export type AuthStackParamList = {
  Login: undefined;
  SignUp: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  InboxTab: undefined;
  ProjectsTab: undefined;
  GalleriesTab: undefined;
  MoreTab: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  CompanyInfo: { fromWizard?: boolean } | undefined;
  Integrations: { fromWizard?: boolean } | undefined;
  ThreadDetail: { inquiry: InquiryItem };
  ProjectDetail: { inquiry: InquiryItem };
  Contacts: undefined;
  Finance: undefined;
  Settings: undefined;
};
