import { apiRequest, getApiBaseUrl, getIdToken, requireAuth, escapeHtml } from "../../scripts/api.js";
import { showToast } from "../../components/toast.js";

export async function initCertificatePage() {
    const user = await requireAuth();
    if (!user) return;

    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("id");

    const selectorEl = document.getElementById("cert-selector");
    const previewEl = document.getElementById("cert-preview-card");
    const emptyEl = document.getElementById("cert-empty-state");
    const statusBanner = document.getElementById("cert-status-banner");
    const downloadBtn = document.getElementById("download-pdf-btn");
    const printBtn = document.getElementById("print-cert-btn");
    const shareBtn = document.getElementById("share-linkedin-btn");

    let certificates = [];
    try {
        const res = await apiRequest("/api/certificates/my");
        certificates = res.data || [];
    } catch (err) {
        console.error("Failed to fetch certificates:", err);
    }

    if (certificates.length === 0) {
        if (previewEl) previewEl.style.display = "none";
        if (emptyEl) emptyEl.style.display = "flex";
        if (downloadBtn) downloadBtn.style.display = "none";
        if (printBtn) printBtn.style.display = "none";
        if (shareBtn) shareBtn.style.display = "none";
        return;
    }

    if (selectorEl && certificates.length > 1) {
        selectorEl.style.display = "block";
        selectorEl.innerHTML = certificates
            .map((c) => `<option value="${escapeHtml(c.certificateId)}">${escapeHtml(c.courseName)} (${escapeHtml(c.status)})</option>`)
            .join("");
    }

    let currentCert = certificates.find((c) => c.certificateId === requestedId) || certificates[0];

    function renderCert(cert) {
        currentCert = cert;
        if (selectorEl) selectorEl.value = cert.certificateId;

        document.getElementById("cert-student-name").textContent = cert.studentName || user.name;
        document.getElementById("cert-course-name").textContent = cert.courseName || "Course";
        document.getElementById("cert-grade").textContent = `${cert.score}% (${cert.rank} Rank)`;
        document.getElementById("cert-id-text").textContent = cert.certificateId;
        const signEl = document.getElementById("cert-instructor-sign");
        if (signEl) signEl.textContent = cert.instructor || "SkillTrix Faculty";

        const qrContainer = document.getElementById("cert-qr-box");
        if (qrContainer) {
            qrContainer.innerHTML = "";
            if (cert.status === "unlocked" && typeof cert.qrCodeDataUrl === "string" && cert.qrCodeDataUrl.startsWith("data:image/")) {
                const img = document.createElement("img");
                img.src = cert.qrCodeDataUrl;
                img.alt = "Verification QR";
                img.style.cssText = "width:100px; height:100px; display:block;";
                qrContainer.appendChild(img);
            } else {
                qrContainer.innerHTML = `<span style="font-size:0.7rem; padding:0.5rem;">Pending Admin Unlock</span>`;
            }
        }

        if (statusBanner) {
            if (cert.status === "unlocked") {
                statusBanner.textContent = "Certificate Unlocked & Verifiable";
                statusBanner.className = "stx-pill-success cert-status-banner";
            } else {
                statusBanner.textContent = "Pending Admin Approval — PDF download & QR verification unlock once approved.";
                statusBanner.className = "stx-pill-warn cert-status-banner";
            }
        }

        if (downloadBtn) {
            downloadBtn.disabled = cert.status !== "unlocked";
            downloadBtn.style.opacity = cert.status === "unlocked" ? "1" : "0.5";
        }
        if (shareBtn) {
            if (cert.status === "unlocked") {
                const verifyUrl = cert.verificationUrl || `${window.location.origin}/frontend/public/verify-certificate.html?id=${encodeURIComponent(cert.certificateId)}`;
                shareBtn.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(verifyUrl)}`;
                shareBtn.target = "_blank";
                shareBtn.rel = "noopener noreferrer";
                shareBtn.style.display = "inline-flex";
            } else {
                shareBtn.style.display = "none";
            }
        }
    }

    if (selectorEl) {
        selectorEl.addEventListener("change", () => {
            const found = certificates.find((c) => c.certificateId === selectorEl.value);
            if (found) renderCert(found);
        });
    }

    if (downloadBtn) {
        downloadBtn.addEventListener("click", async () => {
            if (!currentCert || currentCert.status !== "unlocked") return;
            downloadBtn.disabled = true;
            downloadBtn.textContent = "Downloading...";
            try {
                const token = await getIdToken();
                const resp = await fetch(
                    `${getApiBaseUrl()}/api/certificates/${encodeURIComponent(currentCert.certificateId)}/download`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (!resp.ok) throw new Error("Failed to download PDF");
                const blob = await resp.blob();
                const blobUrl = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = blobUrl;
                a.download = `${currentCert.certificateId}.pdf`;
                a.click();
                URL.revokeObjectURL(blobUrl);
            } catch (err) {
                showToast(err.message || "PDF download failed.", { type: "error" });
            } finally {
                downloadBtn.disabled = false;
                downloadBtn.textContent = "Download PDF";
            }
        });
    }

    renderCert(currentCert);
}
