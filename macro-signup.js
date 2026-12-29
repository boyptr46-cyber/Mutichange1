// Macro signup Runway: paste list akun ke list-akun.txt, satu baris satu akun.
// Format: nama_depan,nama_belakang,email
// Contoh: marco,polo,xx@gmail.com
// Jalankan: node macro-signup.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const SIGNUP_URL = 'https://app.runwayml.com/signup';

function parseList(text) {
  return text.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(line => {
    const [firstName, lastName, email] = line.split(',').map(s => (s || '').trim());
    return { firstName, lastName, email };
  }).filter(a => a.firstName && a.email);
}

async function signupOne(account, profileId) {
  const profileDir = profileId
    ? path.join(__dirname, 'data', 'profiles', String(profileId).replace(/[^a-z0-9-]/gi, '-'))
    : path.join(__dirname, 'profiles', `${account.firstName}-${account.lastName || ''}`.replace(/[^a-z0-9-]/gi, '-'));
  const context = await chromium.launchPersistentContext(profileDir, { headless: false });
  const page = context.pages()[0] || await context.newPage();
  await page.goto(SIGNUP_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
    // Centang verifikasi human (Cloudflare) bila muncul
    const human = page.getByText('Verify you are human').first();
    if (await human.isVisible().catch(() => false)) {
      await human.click().catch(() => {});
      await page.waitForTimeout(4000);
    }
  await page.fill("input[placeholder*='first name' i], input[placeholder*='Nama depan' i]", account.firstName);
  if (account.lastName) {
    await page.fill("input[placeholder*='last name' i], input[placeholder*='Nama belakang' i]", account.lastName);
  }
  await page.fill("input[placeholder*='email' i]", account.email);
  await page.click("button:has-text('Continue'), button:has-text('Lanjutkan')");
  console.log('Continue diklik untuk', account.email);
  return context;
}

(async () => {
  const listFile = path.join(__dirname, 'list-akun.txt');
  if (!fs.existsSync(listFile)) {
    console.log('Buat list-akun.txt dulu, format: nama_depan,nama_belakang,email');
    return;
  }
  const accounts = parseList(fs.readFileSync(listFile, 'utf8'));
  let profileIds = [];
  try { profileIds = JSON.parse(fs.readFileSync(path.join(__dirname, 'macro-profiles.json'), 'utf8')); } catch (e) {}
  for (let i = 0; i < accounts.length; i++) {
    await signupOne(accounts[i], profileIds[i]);
  }
})();
