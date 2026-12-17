
import { useEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";
import "./App.css";

const positive = [
  "Hey SheCare",
  "Hey SheCare (slowly)",
  "Hey SheCare (naturally)",
  "Hey SheCare (a little faster)",
  "Hey SheCare (soft voice)"
];

const negative = [
  "Hey Siri",
  "Hey Sarah",
  "Hey Sherry",
  "Hey Cara",
  "Say a normal everyday sentence"
];

export default function App() {
  const [participant, setParticipant] = useState("");
  const [language, setLanguage] = useState("English");
  const [consent, setConsent] = useState(false);
  const [clips, setClips] = useState({});
  const [active, setActive] = useState("");
  const [error, setError] = useState("");
  const [uploadState, setUploadState] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const recorder = useRef(null);
  const stream = useRef(null);
  const chunks = useRef([]);
  const badgeRef = useRef(null);

  useEffect(() => {
    return () => {
      stream.current?.getTracks().forEach(track => track.stop());

      Object.values(clips).forEach(clip => {
        URL.revokeObjectURL(clip.url);
      });
    };
  }, []);

  const count = kind =>
    Object.keys(clips).filter(key => key.startsWith(kind + "-")).length;

  const total = count("positive") + count("negative");

  const complete =
    count("positive") === 5 && count("negative") === 5;

  const shareMessage = `I'm proud to be a SheCare Safety Ambassador! ❤️

I contributed my voice to help build smarter and safer technology for women.

I'm also part of a community supporting women's learning, technology and career growth.

Your Voice. Your Strength. Our Mission.

#SheCare #SheCareSafetyAmbassador #WomenInTech #WomenSupportingWomen #TechForGood`;

  async function start(key) {
    setError("");

    if (!participant.trim()) {
      setError("Please enter your name or nickname first.");
      return;
    }

    if (!consent) {
      setError("Please accept the recording consent first.");
      return;
    }

    if (
      !navigator.mediaDevices?.getUserMedia ||
      !window.MediaRecorder
    ) {
      setError("Your browser does not support recording. Try Chrome or Edge.");
      return;
    }

    try {
      const audioStream =
        await navigator.mediaDevices.getUserMedia({ audio: true });

      stream.current = audioStream;
      chunks.current = [];

      const type = MediaRecorder.isTypeSupported(
        "audio/webm;codecs=opus"
      )
        ? "audio/webm;codecs=opus"
        : "";

      const mediaRecorder = new MediaRecorder(
        audioStream,
        type ? { mimeType: type } : undefined
      );

      mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) {
          chunks.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks.current, {
          type: mediaRecorder.mimeType || "audio/webm"
        });

        const url = URL.createObjectURL(blob);

        setClips(old => {
          if (old[key]?.url) {
            URL.revokeObjectURL(old[key].url);
          }

          return {
            ...old,
            [key]: {
              url,
              blob,
              name: `${participant.trim().replace(/\s+/g, "_")}_${language}_${key}.webm`
            }
          };
        });

        audioStream.getTracks().forEach(track => track.stop());
        stream.current = null;
        setActive("");
      };

      recorder.current = mediaRecorder;
      setActive(key);
      mediaRecorder.start();

    } catch (err) {
      setError(
        "Microphone permission was blocked. Please allow microphone access and try again."
      );
    }
  }

  function stop() {
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
    }
  }

  function save(key) {
    const clip = clips[key];

    if (!clip) return;

    const link = document.createElement("a");
    link.href = clip.url;
    link.download = clip.name;
    link.click();
  }

  async function submitAll() {
    if (isUploading || submitted) return;

    setError("");
    setUploadState("");

    if (!complete) {
      setError("Please complete all 5 positive and 5 negative recordings.");
      return;
    }

    const endpoint =
      import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL;

    if (!endpoint) {
      setError("Google Drive upload is not configured. Please check your .env file.");
      return;
    }

    setIsUploading(true);
    setUploadState("Preparing your recordings...");

    try {
      const audio = [];

      for (const [key, clip] of Object.entries(clips)) {
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();

          reader.onload = () => {
            resolve(String(reader.result).split(",")[1]);
          };

          reader.onerror = reject;
          reader.readAsDataURL(clip.blob);
        });

        audio.push({
          key,
          filename: clip.name,
          mimeType: clip.blob.type,
          base64: data
        });
      }

      const payload = {
        participant: participant.trim(),
        language,
        submittedAt: new Date().toISOString(),
        recordings: audio
      };

      setUploadState("Sending your recordings to SheCare...");

      await fetch(endpoint, {
        method: "POST",
        mode: "no-cors",
        headers: {
          "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify(payload)
      });

      setUploadState(
        "Your upload request was sent. Please verify the recordings in Google Drive."
      );

      setSubmitted(true);

    } catch (err) {
      setError(
        "Could not send your recordings. Please check your internet connection and try again."
      );
    } finally {
      setIsUploading(false);
    }
  }

  async function createBadgeImage() {
    if (!badgeRef.current) {
      throw new Error("Badge not available.");
    }

    return html2canvas(badgeRef.current, {
      backgroundColor: "#fff5f8",
      scale: 3,
      useCORS: true
    });
  }

  async function downloadBadge() {
    try {
      const canvas = await createBadgeImage();

      const link = document.createElement("a");
      link.download = "SheCare-Safety-Ambassador.png";
      link.href = canvas.toDataURL("image/png");
      link.click();

    } catch (err) {
      setError("Could not download your badge. Please try again.");
    }
  }

  async function shareBadge() {
    try {
      const canvas = await createBadgeImage();

      const blob = await new Promise(resolve => {
        canvas.toBlob(resolve, "image/png");
      });

      if (!blob) {
        throw new Error("Could not create badge image.");
      }

      const file = new File(
        [blob],
        "SheCare-Safety-Ambassador.png",
        { type: "image/png" }
      );

      if (
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: "SheCare Safety Ambassador",
          text: shareMessage,
          files: [file]
        });
      } else {
        await downloadBadge();

        try {
          await navigator.clipboard.writeText(shareMessage);
          alert("Your badge has been downloaded and your caption copied!");
        } catch {
          alert("Your badge has been downloaded. Copy the sharing caption from the website.");
        }
      }

    } catch (err) {
      if (err.name !== "AbortError") {
        setError("Unable to share the badge. Please download it instead.");
      }
    }
  }

  function section(title, desc, items, kind) {
    return (
      <section className="panel">
        <div className="sectionhead">
          <div>
            <small className={kind}>
              {kind === "positive" ? "WAKE PHRASE" : "OTHER SPEECH"}
            </small>
            <h2>{title}</h2>
            <p>{desc}</p>
          </div>

          <b>{count(kind)}/5</b>
        </div>

        {items.map((phrase, index) => {
          const key = kind + "-" + (index + 1);
          const saved = clips[key];

          return (
            <div className="item" key={key}>
              <span className="num">
                {saved ? "✓" : index + 1}
              </span>

              <div className="phrase">
                <strong>{phrase}</strong>
                <small>
                  {saved ? "Recording ready" : "Record this phrase"}
                </small>
              </div>

              {active === key ? (
                <button className="stop" onClick={stop}>
                  ■ Stop
                </button>
              ) : saved ? (
                <button
                  className="saved"
                  onClick={() => save(key)}
                >
                  ↓ Save
                </button>
              ) : (
                <button
                  disabled={!!active || isUploading || submitted}
                  onClick={() => start(key)}
                >
                  ● Record
                </button>
              )}
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <main>
      <header>
        <div className="logo">
          ♥ <b>SheCare</b> Voice Lab
        </div>
        <span>Voice collection</span>
      </header>

      <div className="hero">
        <small>HELP US IMPROVE SHECARE</small>

        <h1>
          Let SheCare learn
          <br />
          <em>your voice.</em>
        </h1>

        <p>
          Record five positive and five negative phrases.
          It only takes a few minutes.
        </p>
      </div>

      <section className="panel">
        <h2>About you</h2>

        <div className="fields">
          <label>
            Participant name or nickname

            <input
              value={participant}
              onChange={event => setParticipant(event.target.value)}
              placeholder="Enter your name"
              disabled={submitted || isUploading}
            />
          </label>

          <label>
            Language

            <select
              value={language}
              onChange={event => setLanguage(event.target.value)}
              disabled={submitted || isUploading}
            >
              {[
                "English",
                "Telugu",
                "Hindi",
                "Tamil",
                "Kannada",
                "Malayalam",
                "Other"
              ].map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={event => setConsent(event.target.checked)}
            disabled={submitted || isUploading}
          />

          I voluntarily agree to contribute these voice recordings
          for developing and evaluating the SheCare voice assistant.
          I understand participation is optional.
        </label>

        <p className="privacy-note">
          Your recordings will be used for SheCare voice technology
          development and evaluation. Please contact
          support@shecare.fit for questions or deletion requests.
        </p>
      </section>

      <section className="panel progress">
        <div>
          <b>Your progress</b>
          <b>{total}/10</b>
        </div>

        <div className="bar">
          <span style={{ width: total * 10 + "%" }} />
        </div>

        <small>
          Positive {count("positive")}/5 · Negative {count("negative")}/5
        </small>
      </section>

      {error && <div className="error">{error}</div>}

      {active && (
        <div className="recording">
          ● Recording... Say the phrase, then press Stop.
        </div>
      )}

      {section(
        "Positive recordings",
        "Say Hey SheCare in these five ways.",
        positive,
        "positive"
      )}

      {section(
        "Negative recordings",
        "Say each phrase shown. These help prevent false activations.",
        negative,
        "negative"
      )}

      <section className="panel finish">
        <div>
          <h2>
            {complete ? "Thank you for contributing!" : "Finish your recordings"}
          </h2>

          <p>
            {complete
              ? "All ten recordings are ready."
              : `${10 - total} recordings remaining. Complete all ten to finish.`}
          </p>
        </div>

        {complete && !submitted && (
          <div className="submit-actions">
            <button
              className="all"
              onClick={submitAll}
              disabled={isUploading}
            >
              {isUploading
                ? "Submitting..."
                : "↑ Submit all 10 to Google Drive"}
            </button>

            <button
              className="local"
              onClick={() =>
                Object.keys(clips).forEach((key, index) =>
                  setTimeout(() => save(key), index * 300)
                )
              }
            >
              ↓ Download a backup
            </button>
          </div>
        )}

        {uploadState && (
          <div className="recording">
            {uploadState}
          </div>
        )}
      </section>

      <section className="panel mission">
        <h2>Why your voice matters ❤️</h2>

        <p>
          Your voice can help us build technology that makes women
          feel safer, supported and heard.
        </p>

        <h3>How we use your recordings</h3>

        <ul>
          <li>
            Train SheCare to recognize the Hey SheCare wake phrase.
          </li>
          <li>
            Reduce false activations from similar-sounding phrases.
          </li>
          <li>
            Improve recognition across different voices, accents and languages.
          </li>
          <li>
            Evaluate and improve our voice recognition model.
          </li>
        </ul>

        <div className="sos-mission">
          <div className="sos-icon">🛡️</div>

          <h3>Building a safer tomorrow for women</h3>

          <p>
            We are developing voice-activated SOS alerts for women.
            Our vision is to help women quickly alert their trusted
            contacts during emergency situations, even when they
            cannot easily reach for their phones.
          </p>

          <p>
            Your contribution helps us develop and improve the voice
            recognition technology behind this vision.
          </p>
        </div>

        <p className="mission-thanks">
          Together, let's build technology that listens,
          understands and supports women. ❤️
        </p>
      </section>

      <section className="panel ambassador-benefit">
        <h2>🎓 Grow with SheCare</h2>

        <p>
          SheCare Safety Ambassadors can get access to free
          technical bootcamps designed to support learning,
          technical skills and career growth.
        </p>

        <small>
          Bootcamp access is subject to availability and registration.
          Contact our support team for details.
        </small>
      </section>

      <section className="panel support-section">
        <h3>💌 Need help or have questions?</h3>

        <p>
          For any queries about SheCare, your ambassador badge,
          voice recordings or free technical bootcamps, contact us.
        </p>

        <a href="mailto:support@shecare.fit">
          support@shecare.fit
        </a>
      </section>

      {submitted && (
        <div className="success-overlay">
          <div className="success-card">
            <div className="celebration">
              ✨ 🌸 ✨
            </div>

            <div className="woman-animation">
              <div className="woman-face">👩🏻</div>
              <div className="floating-heart heart-one">❤️</div>
              <div className="floating-heart heart-two">💗</div>
              <div className="floating-heart heart-three">🌷</div>
            </div>

            <h2>You're making a difference!</h2>

            <p>
              Thank you for lending your voice to SheCare.
              Every contribution brings us one step closer to
              building smarter and safer technology for women.
            </p>

            <div className="thank-you">
              Your Voice. Your Strength. Our Mission. ❤️
            </div>

            <div className="contributor-badge" ref={badgeRef}>
              <div className="badge-icon">🛡️</div>

              <span className="badge-label">
                OFFICIAL RECOGNITION
              </span>

              <h2>SHECARE</h2>
              <h2>SAFETY AMBASSADOR</h2>

              <div className="badge-divider">
                ✦ ❤️ ✦
              </div>

              <strong>{participant || "SheCare Contributor"}</strong>

              <p>Women Supporting Women</p>

              <small>Voice Contributor · SheCare Community</small>

              <div className="badge-heart">
                Your Voice. Your Strength. Our Mission.
              </div>
            </div>

            <div className="ambassador-benefit">
              <h3>🎓 Grow with SheCare</h3>

              <p>
                As a SheCare Safety Ambassador, you can get access
                to free technical bootcamps to support your
                learning and career growth.
              </p>
            </div>

            <div className="badge-actions">
              <button onClick={downloadBadge}>
                ↓ Download My Badge
              </button>

              <button onClick={shareBadge}>
                ↗ Share My Achievement
              </button>
            </div>

            <p className="support-text">
              Questions? Contact us at{" "}
              <a href="mailto:support@shecare.fit">
                support@shecare.fit
              </a>
            </p>

            <button
              className="continue-button"
              onClick={() => setSubmitted(false)}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      <footer>
        Made with care · SheCare
        <br />
        Questions?{" "}
        <a href="mailto:support@shecare.fit">
          support@shecare.fit
        </a>
      </footer>
    </main>
  );
}
