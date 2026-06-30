import admin from 'firebase-admin';

export const initFirebase = () => {
  if (!admin.apps.length) {
    try {
      if (process.env.FIREBASE_PRIVATE_KEY?.includes('...')) {
        console.warn('⚠️ Firebase credentials missing or invalid in .env. Push notifications disabled.');
        return;
      }
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        }),
      });
      console.log('🔥 Firebase initialized');
    } catch (e) {
      console.error('⚠️ Firebase init failed:', e.message);
    }
  }
};

export const sendPushNotification = async (params: {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}) => {
  try {
    await admin.messaging().send({
      token: params.token,
      notification: {
        title: params.title,
        body: params.body,
      },
      data: params.data || {},
      android: {
        priority: 'high',
        notification: {
          sound: 'default',
          clickAction: 'FLUTTER_NOTIFICATION_CLICK',
        },
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1,
          },
        },
      },
    });
    console.log(`📲 Push notification sent successfully to token: ${params.token.slice(0, 10)}...`);
  } catch (error) {
    console.error('FCM Error:', error);
  }
};
