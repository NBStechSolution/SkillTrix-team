import { renderUserCoursesGrid } from "../../scripts/courses.js";

document.addEventListener("DOMContentLoaded", () => {
    const searchInput = document.getElementById("courses-search");
    const categorySelect = document.getElementById("courses-category");
    const sortSelect = document.getElementById("courses-sort");
    const chips = document.querySelectorAll("[data-cat-chip]");

    const syncChipStates = (activeCategory) => {
        chips.forEach((chip) => {
            const isActive = chip.dataset.catChip === activeCategory;
            chip.classList.toggle("active", isActive);
            chip.setAttribute("aria-pressed", String(isActive));
        });
    };

    const load = () => {
        const category = categorySelect?.value || "All";
        syncChipStates(category);
        renderUserCoursesGrid("user-courses-grid", {
            search: searchInput?.value.trim() || "",
            category,
            sort: sortSelect?.value || "popular",
        });
    };

    if (searchInput) {
        let timer;
        searchInput.addEventListener("input", () => {
            clearTimeout(timer);
            timer = setTimeout(load, 250);
        });
    }
    if (categorySelect) {
        categorySelect.addEventListener("change", load);
    }
    if (sortSelect) {
        sortSelect.addEventListener("change", load);
    }
    chips.forEach((chip) => {
        chip.addEventListener("click", () => {
            if (categorySelect) categorySelect.value = chip.dataset.catChip || "All";
            load();
        });
    });

    load();
});
