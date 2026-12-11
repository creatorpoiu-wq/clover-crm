const { SquareClient, SquareEnvironment } = require('square');
const client = new SquareClient({
  environment: SquareEnvironment.Sandbox,
  bearerAuthCredentials: {
    accessToken: 'test'
  }
});
console.log(Object.keys(client));
