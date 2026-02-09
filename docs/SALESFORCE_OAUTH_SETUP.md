# Salesforce OAuth Setup Guide
## Enable Auto Token Refresh for BI Reporting Platform

---

## Overview

This guide will help you set up OAuth 2.0 with refresh tokens so your Salesforce connection automatically refreshes when access tokens expire.

**Time Required:** ~15 minutes

---

## Step 1: Create a Connected App in Salesforce

### 1.1 Navigate to Connected Apps

1. Log in to Salesforce
2. Go to **Setup** (gear icon → Setup)
3. In Quick Find, search for **"App Manager"**
4. Click **New Connected App** (top right)

### 1.2 Basic Information

Fill in the following:

| Field | Value |
|-------|-------|
| **Connected App Name** | `BI Reporting Platform` |
| **API Name** | `BI_Reporting_Platform` (auto-fills) |
| **Contact Email** | Your email address |

### 1.3 Enable OAuth Settings

1. Check ✅ **Enable OAuth Settings**

2. Set **Callback URL**:
   ```
   http://localhost:3000/api/auth/salesforce/callback
   ```
   
   For production, add your deployed URL:
   ```
   https://your-app.vercel.app/api/auth/salesforce/callback
   ```

3. Select **OAuth Scopes** (move these to "Selected"):
   - `Access the identity URL service (id, profile, email, address, phone)`
   - `Manage user data via APIs (api)`
   - `Perform requests at any time (refresh_token, offline_access)`
   - `Access unique user identifiers (openid)`

4. ✅ Check **Require Proof Key for Code Exchange (PKCE)** - Optional but recommended
5. ✅ Check **Require Secret for Web Server Flow**
6. ✅ Check **Require Secret for Refresh Token Flow**

### 1.4 Save and Wait

1. Click **Save**
2. Click **Continue**
3. **Wait 2-10 minutes** for Salesforce to activate the app

---

## Step 2: Get Your OAuth Credentials

### 2.1 Find Consumer Key and Secret

1. Go to **Setup** → **App Manager**
2. Find your **BI Reporting Platform** app
3. Click the dropdown arrow → **View**
4. Click **Manage Consumer Details**
5. Verify your identity (Salesforce will send a code to your email/phone)
6. Copy:
   - **Consumer Key** → This is your `CLIENT_ID`
   - **Consumer Secret** → This is your `CLIENT_SECRET`

---

## Step 3: Configure Environment Variables

Add these to your `.env` file:

```env
# Salesforce OAuth Configuration
SALESFORCE_CLIENT_ID=your_consumer_key_here
SALESFORCE_CLIENT_SECRET=your_consumer_secret_here
SALESFORCE_REDIRECT_URI=http://localhost:3000/api/auth/salesforce/callback
```

**For Production (Vercel):**
Add these same variables in your Vercel project settings:
- Project → Settings → Environment Variables

---

## Step 4: Authorize Your App

### 4.1 Generate the Authorization URL

Open this URL in your browser (replace `YOUR_CLIENT_ID`):

**For Production Salesforce:**
```
https://login.salesforce.com/services/oauth2/authorize?response_type=code&client_id=YOUR_CLIENT_ID&redirect_uri=http://localhost:3000/api/auth/salesforce/callback&scope=api%20refresh_token%20offline_access%20id
```

**For Sandbox:**
```
https://test.salesforce.com/services/oauth2/authorize?response_type=code&client_id=YOUR_CLIENT_ID&redirect_uri=http://localhost:3000/api/auth/salesforce/callback&scope=api%20refresh_token%20offline_access%20id
```

### 4.2 Complete Authorization

1. Log in to Salesforce when prompted
2. Click **Allow** to grant permissions
3. You'll be redirected to your app with the tokens

### 4.3 Save the Tokens

After redirect, you'll see the Data Sources page with:
- ✅ **Access Token** - Short-lived (2-12 hours)
- ✅ **Refresh Token** - Long-lived (until revoked)
- ✅ **Instance URL** - Your Salesforce org URL

Create or edit your Salesforce data source with these values.

---

## Step 5: Test the Connection

1. Go to **Data Sources** in your app
2. Your Salesforce connection should show **Connected** (green)
3. The token will now auto-refresh when it expires!

---

## Troubleshooting

### Error: "redirect_uri_mismatch"

**Cause:** The callback URL doesn't match what's configured in Salesforce.

**Fix:** 
1. Go to Salesforce Setup → App Manager → Your App → Edit
2. Ensure the Callback URL exactly matches your redirect_uri
3. Wait 2-10 minutes for changes to propagate

### Error: "invalid_grant"

**Cause:** The refresh token has been revoked or expired.

**Fix:** 
1. Re-authorize by visiting the authorization URL again
2. Get a new refresh token

### Error: "retry your request"

**Cause:** Transient Salesforce error.

**Fix:** Wait a few seconds and try again. The app will auto-retry.

### Token Not Refreshing

**Check:**
1. `.env` has `SALESFORCE_CLIENT_ID` and `SALESFORCE_CLIENT_SECRET`
2. Restart the dev server after adding env vars
3. The Connected App in Salesforce is active (not draft)

---

## Security Best Practices

1. **Never commit** `.env` files to git
2. **Use environment variables** in production (Vercel, etc.)
3. **Limit OAuth scopes** to only what's needed
4. **Rotate refresh tokens** periodically
5. **Monitor** connected app usage in Salesforce Setup

---

## Quick Reference

### URLs

| Environment | Authorization URL |
|-------------|-------------------|
| Production | `https://login.salesforce.com/services/oauth2/authorize` |
| Sandbox | `https://test.salesforce.com/services/oauth2/authorize` |

### Required Scopes

| Scope | Purpose |
|-------|---------|
| `api` | Access Salesforce APIs |
| `refresh_token` | Get refresh tokens |
| `offline_access` | Tokens work when user is offline |
| `id` | Access user identity info |

### Environment Variables

```env
SALESFORCE_CLIENT_ID=YOUR_CONSUMER_KEY_HERE
SALESFORCE_CLIENT_SECRET=YOUR_CONSUMER_SECRET_HERE
SALESFORCE_REDIRECT_URI=http://localhost:3000/api/auth/salesforce/callback
```

**⚠️ Never commit real credentials to git!**

---

## Support

If you encounter issues:
1. Check the browser console for errors
2. Check the terminal/server logs
3. Verify your Connected App settings in Salesforce
4. Ensure environment variables are loaded (restart server)


