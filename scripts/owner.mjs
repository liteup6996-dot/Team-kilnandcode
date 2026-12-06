import {password,random} from '../src/store.mjs';
const email=process.argv[2];if(!email||!email.includes('@'))throw Error('Usage: npm run owner -- your@email.com');
const secret=random(18), verifier=await password(secret,random(24),100000);
console.log('Copy these values into Vercel environment variables (never GitHub):\nCF_LOGIN_EMAIL='+email.toLowerCase()+'\nCF_LOGIN_VERIFIER='+verifier+'\nCF_SECRET_KEY='+random(32)+'\nYour generated sign-in password: '+secret);
