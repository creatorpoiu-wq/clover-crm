const { SquareClient, SquareEnvironment } = require('square');
const client = new SquareClient({
  environment: SquareEnvironment.Sandbox,
  token: 'test'
});
console.log(Object.keys(client));
