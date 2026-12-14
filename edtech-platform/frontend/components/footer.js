import { apiRequest } from "../scripts/api.js";
import { showToast } from "./toast.js";

export function initNewsletterForm() {
    const subscribeBox = document.querySelector(".subscribe-form");
    if (!subscribeBox) return;

    const input = subscribeBox.querySelector("input[type='email']");
    const btn = subscribeBox.querySelector("button");
    if (!input || !btn) return;

    btn.addEventListener("click", async (e) => {
        e.preventDefault();
        const email = input.value.trim();
        if (!email) {
            showToast("Please enter your email address.", { type: "warning" });
            return;
        }
        btn.disabled = true;
        try {
            const res = await apiRequest("/api/newsletter", {
                method: "POST",
                auth: false,
                body: JSON.stringify({ email }),
            });
            input.value = "";
            showToast(res.message || "Subscribed successfully!", { type: "success" });
        } catch (err) {
            showToast(err.message || "Could not subscribe.", { type: "error" });
        } finally {
            btn.disabled = false;
        }
    });
}
