import { useEffect, useState } from "react";

type SuggestionMode = "generic" | "open" | "hiring";

type Suggestion = {
  title: string;
  text: string;
};

type LinkedInProfile = {
  firstName: string;
  lastName: string;
  picture?: string;
} | null;

const modeMeta: Record<SuggestionMode, { title: string; description: string; accent: string }> = {
  generic: {
    title: "Generic suggestion",
    description: "Balanced profile feedback for any LinkedIn user.",
    accent: "#2563eb",
  },
  open: {
    title: "Job seeker / Open to work",
    description: "Advice for candidates who want to attract recruiters and employers.",
    accent: "#ea580c",
  },
  hiring: {
    title: "Recruiter / Hiring",
    description: "Recommendations for hiring managers and recruiters building their employer brand.",
    accent: "#7c3aed",
  },
};

const urlIsValid = (value: string) => {
  try {
    const url = new URL(value.trim());
    return ["www.linkedin.com", "linkedin.com"].includes(url.hostname) && url.pathname.length > 1;
  } catch {
    return false;
  }
};

const extractLinkedInHandle = (value: string) => {
  return value
    .replace(/https?:\/\//, "")
    .replace(/www\./, "")
    .replace(/linkedin\.com\//, "")
    .replace(/\?.*$/, "")
    .replace(/\/.*$/, "")
    .trim();
};

const buildSuggestions = (mode: SuggestionMode, focus: string) => {
  const focusText = focus ? ` Focus on ${focus}.` : "";

  if (mode === "open") {
    return [
      {
        title: "Headline",
        text: `Use a clear headline like: "Open to work | Experienced professional${focus ? ` in ${focus}` : ""}" to show availability.${focusText}`,
      },
      {
        title: "About section",
        text: "Write a short About section that states what you do, the impact you deliver, and that you are open to new opportunities.",
      },
      {
        title: "Profile action",
        text: "Enable Open to Work and add relevant skills. Share a post saying you are available for roles in your field.",
      },
    ];
  }

  if (mode === "hiring") {
    return [
      {
        title: "Headline",
        text: "Use a headline like: \"Hiring now | Recruiting top talent | Talent leader\" so candidates know you are actively hiring.",
      },
      {
        title: "About section",
        text: "Describe the roles you are hiring for and the type of candidates you want. Keep it easy for talent to understand your focus.",
      },
      {
        title: "Profile action",
        text: "Add a hiring banner, list open roles in a post, and make your contact details easy to find.",
      },
    ];
  }

  return [
    {
      title: "Headline",
      text: `Write a headline that explains who you are and what you do${focus ? `, with a focus on ${focus}` : ""}. Keep it concise and strong.`,
    },
    {
      title: "About section",
      text: "Begin with what you do, describe one recent result, and finish with what you are looking to achieve next.",
    },
    {
      title: "Profile action",
      text: "Add relevant skills, pin your top strengths, and use Featured to show your best work.",
    },
  ];
};

function App() {
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [mode, setMode] = useState<SuggestionMode>("generic");
  const [careerFocus, setCareerFocus] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [linkedInProfile, setLinkedInProfile] = useState<LinkedInProfile>(null);

  const validLink = urlIsValid(linkedinUrl);
  const handle = extractLinkedInHandle(linkedinUrl) || "linkedin-profile";
  const suggestions = validLink ? buildSuggestions(mode, careerFocus) : [];
  const modeInfo = modeMeta[mode];
  const backendUrl = import.meta.env.VITE_API_URL || "http://localhost:4000";
  const avatarUrl = linkedInProfile?.picture
    ? linkedInProfile.picture
    : `https://api.dicebear.com/6.x/initials/svg?seed=${encodeURIComponent(handle)}&backgroundColor=blue`;

  const decodeBase64 = (input: string) => {
    try {
      const binary = atob(input);
      const percentEncoded = Array.from(binary)
        .map((char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`)
        .join("");
      return decodeURIComponent(percentEncoded);
    } catch {
      return atob(input);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get("linkedinProfile");
    if (!encoded) return;

    try {
      const decoded = JSON.parse(decodeBase64(encoded));
      setLinkedInProfile(decoded);
      params.delete("linkedinProfile");
      const url = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
      window.history.replaceState({}, "", url);
    } catch (error) {
      console.error("Failed to parse LinkedIn profile data", error);
    }
  }, []);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      alert("Copy failed. Please paste manually.");
    }
  };

  const connectWithLinkedIn = () => {
    window.location.href = `${backendUrl}/api/auth/linkedin`;
  };

  return (
    <div className="app-shell simple-app">
      <header className="hero-card">
        <div>
          <span className="eyebrow">LinkedIn Optimiser</span>
          <h1>Simple LinkedIn suggestions in one step</h1>
          <p>Connect with LinkedIn or enter a profile link, choose one option, and get friendly, copy-ready advice.</p>
        </div>
      </header>

      <main>
        <section className="card input-card">
          <label>
            LinkedIn profile link
            <input
              type="url"
              placeholder="https://www.linkedin.com/in/john-doe"
              value={linkedinUrl}
              onChange={(event) => setLinkedinUrl(event.target.value)}
            />
          </label>

          <div className="mode-buttons">
            {Object.entries(modeMeta).map(([key, info]) => (
              <button
                key={key}
                type="button"
                className={mode === key ? "mode-button active" : "mode-button"}
                onClick={() => setMode(key as SuggestionMode)}
              >
                <strong>{info.title}</strong>
                <span>{info.description}</span>
              </button>
            ))}
          </div>

          <label>
            Optional focus
            <input
              type="text"
              placeholder="Leadership, hiring, product, growth"
              value={careerFocus}
              onChange={(event) => setCareerFocus(event.target.value)}
            />
          </label>

          <button className="connect-button" type="button" onClick={connectWithLinkedIn}>
            Connect with LinkedIn
          </button>

          <div className="help-row">
            <p>
              {validLink
                ? `Selected mode: ${modeInfo.title}.` + (careerFocus ? ` Focus: ${careerFocus}.` : "")
                : "Enter a valid LinkedIn profile URL to enable suggestions."}
            </p>
          </div>
        </section>

        <section className="card output-card">
          <div className="output-top">
            <div>
              <h2>{modeInfo.title}</h2>
              <p>{modeInfo.description}</p>
            </div>
            <div className="profile-preview">
              <img src={avatarUrl} alt="Profile preview" />
              <p>
                {linkedInProfile
                  ? `${linkedInProfile.firstName} ${linkedInProfile.lastName}`
                  : validLink
                  ? handle
                  : "LinkedIn profile"}
              </p>
              {linkedInProfile ? (
                <small className="photo-note">LinkedIn photo loaded via OAuth.</small>
              ) : (
                validLink && (
                  <small className="photo-note">
                    Connect with LinkedIn to load your real profile image.
                  </small>
                )
              )}
            </div>
          </div>

          {validLink ? (
            <div className="suggestions-grid">
              {suggestions.map((item) => (
                <article key={item.title} className="suggestion-card">
                  <div className="suggestion-title">
                    <h3>{item.title}</h3>
                    <button className="copy" type="button" onClick={() => handleCopy(item.text)}>
                      {copied === item.text ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <p>Use a valid LinkedIn URL and select the right suggestion type to get quick profile advice.</p>
            </div>
          )}
        </section>
      </main>

      <footer>
        <p>Fast, friendly, and easy LinkedIn guidance for generic, open-to-work, and recruiting profiles.</p>
      </footer>
    </div>
  );
}

export default App;
