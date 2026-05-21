const express = require("express");
const cors = require("cors");
const path = require("path");
const crypto = require("crypto");
require("dotenv").config();

const {
  LINKEDIN_CLIENT_ID,
  LINKEDIN_CLIENT_SECRET,
  LINKEDIN_REDIRECT_URI,
  FRONTEND_URL = "http://localhost:5173",
  PORT = 4000,
} = process.env;

if (!LINKEDIN_CLIENT_ID || !LINKEDIN_CLIENT_SECRET || !LINKEDIN_REDIRECT_URI) {
  console.warn("Missing LinkedIn OAuth environment variables in .env.");
}

const app = express();
app.use(cors());
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

const oauthStates = new Set();

app.get("/api/auth/linkedin", (req, res) => {
  const state = crypto.randomBytes(16).toString("hex");
  oauthStates.add(state);

  const params = new URLSearchParams({
    response_type: "code",
    client_id: LINKEDIN_CLIENT_ID,
    redirect_uri: LINKEDIN_REDIRECT_URI,
    state,
    scope: "r_liteprofile",
  });

  res.redirect(`https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`);
});

const parseProfilePicture = (profile) => {
  const elements = profile?.profilePicture?.["displayImage~"]?.elements || [];
  const images = elements.flatMap((element) => element?.identifiers || []);
  if (!images.length) return null;
  // Use the highest width available
  const sorted = images.sort((a, b) => (b?.width || 0) - (a?.width || 0));
  return sorted[0]?.identifier || null;
};

app.get("/api/auth/linkedin/callback", async (req, res) => {
  const { code, state } = req.query;

  if (!code || !state || !oauthStates.has(state)) {
    return res.status(400).send("Invalid LinkedIn OAuth callback.");
  }

  oauthStates.delete(state);

  try {
    const tokenParams = new URLSearchParams({
      grant_type: "authorization_code",
      code: String(code),
      redirect_uri: LINKEDIN_REDIRECT_URI,
      client_id: LINKEDIN_CLIENT_ID,
      client_secret: LINKEDIN_CLIENT_SECRET,
    });

    const tokenResponse = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenParams.toString(),
    });

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    if (!accessToken) {
      console.error("LinkedIn token error", tokenData);
      return res.status(500).send("Failed to retrieve LinkedIn access token.");
    }

    const profileResponse = await fetch(
      "https://api.linkedin.com/v2/me?projection=(id,localizedFirstName,localizedLastName,profilePicture(displayImage~:playableStreams))",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    const profileData = await profileResponse.json();
    const profile = {
      firstName: profileData.localizedFirstName || "",
      lastName: profileData.localizedLastName || "",
      picture: parseProfilePicture(profileData) || "",
    };

    const payload = Buffer.from(JSON.stringify(profile)).toString("base64");
    const redirectUrl = `${FRONTEND_URL}?linkedinProfile=${encodeURIComponent(payload)}`;
    return res.redirect(redirectUrl);
  } catch (error) {
    console.error(error);
    return res.status(500).send("LinkedIn OAuth failed.");
  }
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "dist")));
  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "dist", "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`LinkedIn OAuth server is running on port ${PORT}`);
});
