import fs from 'node:fs';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const configPath = new URL('../../firebase-applet-config.json', import.meta.url);
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
  projectId: string;
};

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: process.env['GOOGLE_CLOUD_PROJECT'] || firebaseConfig.projectId,
    });

export const adminAuth = getAuth(adminApp);

