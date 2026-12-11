const { Client, Environment } = require('square');
const client = new Client({
  environment: Environment.Sandbox,
  accessToken: 'test'
});
console.log(client);
