import { escapeHtml } from "../scripts/api.js";

export function renderQuizQuestionCard(questionObj, index, total, selectedIndex, onSelect) {
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
        <div class="question-text">${index + 1}. ${escapeHtml(questionObj.question)}</div>
        <div class="options" role="radiogroup" aria-label="Question ${index + 1}"></div>
    `;

    const optionsEl = wrapper.querySelector(".options");
    const groupName = `q_${escapeHtml(questionObj.id || index)}`;
    (questionObj.options || []).forEach((optText, optIdx) => {
        const isSelected = Number(selectedIndex) === optIdx;
        const optionLabel = document.createElement("label");
        optionLabel.className = `option ${isSelected ? "selected" : ""}`;
        optionLabel.innerHTML = `
            <input type="radio" name="${groupName}" value="${optIdx}" ${isSelected ? "checked" : ""}>
            <span>${escapeHtml(optText)}</span>
        `;
        const radioInput = optionLabel.querySelector("input");
        radioInput.addEventListener("change", () => {
            optionsEl.querySelectorAll(".option").forEach((el) => el.classList.remove("selected"));
            optionLabel.classList.add("selected");
            onSelect(optIdx);
        });
        optionsEl.appendChild(optionLabel);
    });

    return wrapper;
}
