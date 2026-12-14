// Prints production secrets. Paste them into your host's secret settings; never commit them.
import crypto from 'node:crypto';

const pem = crypto.generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' });
console.log(`JWT_SECRET=${crypto.randomBytes(48).toString('hex')}`);
console.log(`DATA_ENCRYPTION_KEY=${crypto.randomBytes(32).toString('hex')}`);
console.log(`CERT_SIGNING_KEY=${Buffer.from(pem).toString('base64')}`);
