# IsuruEats API Roadmap

## 1. SUPER ADMIN APIs (/api/super/*)
- **Dashboard**: `GET /dashboard` (Stats, trends, rankings)
- **Restaurants**: `GET /`, `POST /` (with auto-creds), `PUT /:id`, `DELETE /:id`
- **Commissions**: `GET /commissions`, `PUT /:id/mark-paid`
- **Analytics**: `GET /analytics/revenue`, `GET /analytics/orders`
- **Users**: `GET /customers`, `GET /admins`

## 2. RESTAURANT ADMIN APIs (/api/admin/*)
- **Dashboard**: `GET /dashboard` (Today's stats)
- **Orders & KDS**: `GET /orders`, `PUT /:id/status`, `GET /kitchen/active`
- **Menu**: `GET /categories`, `POST /categories`, `GET /dishes`, `POST /dishes`
- **Tables**: `GET /tables`, `POST /tables`, `GET /tables/:id/qr`
- **Sessions**: `GET /sessions/active`, `PUT /sessions/:id/close`
- **POS**: `POST /pos/order`, `POST /pos/bill`
- **Reports**: `GET /reports/daily`, `GET /reports/export?format=pdf`
- **Offers**: `GET /offers`, `POST /offers`

## 3. MOBILE APP APIs (/api/*)
- **Auth**: `POST /auth/otp/send`, `POST /auth/otp/verify`, `GET /auth/me`
- **Home**: `GET /home`
- **Menu/Search**: `GET /restaurants`, `GET /restaurants/:id/menu`, `GET /dishes/search`
- **Orders**: `POST /orders`, `GET /orders/:id/track`
- **Dine-In**: `POST /tables/scan`, `POST /tables/session/start`, `POST /tables/session/:id/bill`
- **Favorites**: `GET /favorites`, `POST /favorites`
- **Offers**: `GET /offers`, `POST /offers/validate-promo`
- **Notifications**: `GET /notifications`
