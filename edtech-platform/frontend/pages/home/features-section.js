import { apiRequest } from "../../scripts/api.js";
import { showToast } from "../../components/toast.js";

export function initContactAndFeatures() {
    const contactForm = document.getElementById("contact-form");
    if (contactForm) {
        contactForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const name = document.getElementById("contact-name").value.trim();
            const email = document.getElementById("contact-email").value.trim();
            const message = document.getElementById("contact-message").value.trim();
            const btn = contactForm.querySelector("button[type='submit']");
            if (btn) btn.disabled = true;

            try {
                const res = await apiRequest("/api/contact", {
                    method: "POST",
                    auth: false,
                    body: JSON.stringify({ name, email, message }),
                });
                contactForm.reset();
                showToast(res.message || "Message sent!", { type: "success" });
            } catch (err) {
                showToast(err.message || "Failed to send message.", { type: "error" });
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }
}
