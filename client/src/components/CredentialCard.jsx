import { useState } from 'react';
import { SITE } from '../config/site.js';

// Shows a student's new login details once, with Copy and WhatsApp buttons
export default function CredentialCard({ cred, onClose }) {
  const [copied, setCopied] = useState(false);
  const loginUrl = `${window.location.origin}/login`;
  const text =
    `Welcome to ${SITE.name}, ${cred.name}!\n` +
    `Your student portal login:\nStudent ID: ${cred.studentId}\nPIN: ${cred.pin}\nLogin here: ${loginUrl}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="cred" role="status">
      <b>Login details for {cred.name}</b>
      <div className="cred-row">
        <div><span>Student ID</span><code>{cred.studentId}</code></div>
        <div><span>PIN</span><code>{cred.pin}</code></div>
      </div>
      <p className="note">The PIN is shown only now. Share it with the student before closing.</p>
      <div className="row">
        <a className="btn" href={`https://wa.me/91${cred.mobile}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          Send on WhatsApp
        </a>
        <button className="ghost" onClick={copy}>{copied ? 'Copied ✓' : 'Copy details'}</button>
        {onClose && <button className="ghost" onClick={onClose}>Done</button>}
      </div>
    </div>
  );
}
