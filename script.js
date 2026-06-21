const searchForm = document.getElementById("search-form");
const usernameInput = document.getElementById("username-input");
const fetchBtn = document.getElementById("fetch-btn");
const alertContainer = document.getElementById("alert-container");
const userInfo = document.getElementById("user-info");
const userAvatar = document.getElementById("user-avatar");
const userName = document.getElementById("user-name");
const userBio = document.getElementById("user-bio");
const repoCount = document.getElementById("repo-count");
const summarySection = document.getElementById("summary-section");
const summaryTotalRepos = document.getElementById("summary-total-repos");
const summaryTotalStars = document.getElementById("summary-total-stars");
const summaryTopLanguage = document.getElementById("summary-top-language");
const chartSection = document.getElementById("chart-section");
const languageChartCanvas = document.getElementById("language-chart");
const reposSection = document.getElementById("repos-section");
const repoFilterInput = document.getElementById("repo-filter-input");
const filterResultCount = document.getElementById("filter-result-count");
const filterNoResults = document.getElementById("filter-no-results");
const reposGrid = document.getElementById("repos-grid");
const emptyState = document.getElementById("empty-state");
const themeToggle = document.getElementById("theme-toggle");

let allRepos = [];
let languageChart = null;

const THEME_STORAGE_KEY = "github-dashboard-theme";

const LANGUAGE_COLORS = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Python: "#3572A5",
  Java: "#b07219",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Ruby: "#701516",
  Go: "#00ADD8",
  Rust: "#dea584",
  C: "#555555",
  "C++": "#f34b7d",
  "C#": "#178600",
  PHP: "#4F5D95",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Shell: "#89e051",
  Vue: "#41b883",
  Dart: "#00B4AB",
};

const FALLBACK_CHART_COLORS = [
  "#a371f7",
  "#f778ba",
  "#79c0ff",
  "#ffa657",
  "#7ee787",
  "#ff7b72",
  "#d2a8ff",
  "#56d364",
];

repoFilterInput.addEventListener("input", () => {
  filterRepos(repoFilterInput.value.trim());
});

themeToggle.addEventListener("click", toggleTheme);
initTheme();

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  if (!username) return;

  clearAlert();
  setLoading(true);
  hideUserInfo();
  hideSummary();
  hideLanguageChart();
  hideRepos();
  emptyState.classList.add("d-none");

  try {
    const user = await fetchUser(username);
    const repos = await fetchRepos(username);

    displayUserInfo(user, repos.length);
    displayRepos(repos);
  } catch (error) {
    showAlert(error.message);
    emptyState.classList.remove("d-none");
  } finally {
    setLoading(false);
  }
});

async function fetchUser(username) {
  const response = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`);

  if (response.status === 404) {
    throw new Error(`User "${username}" was not found on GitHub.`);
  }

  if (!response.ok) {
    throw new Error(getApiErrorMessage(response));
  }

  return response.json();
}

async function fetchRepos(username) {
  const response = await fetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=100`
  );

  if (!response.ok) {
    throw new Error(getApiErrorMessage(response));
  }

  return response.json();
}

function getApiErrorMessage(response) {
  if (response.status === 403) {
    return "GitHub API rate limit exceeded. Please try again later.";
  }
  return `Failed to fetch data (HTTP ${response.status}).`;
}

function displayUserInfo(user, count) {
  userAvatar.src = user.avatar_url;
  userAvatar.alt = `${user.login}'s avatar`;
  userName.textContent = user.name || user.login;
  userBio.textContent = user.bio || "No bio available.";
  repoCount.textContent = `${count} public ${count === 1 ? "repository" : "repositories"}`;
  userInfo.classList.remove("d-none");
}

function displayRepos(repos) {
  allRepos = [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count);
  repoFilterInput.value = "";
  reposGrid.innerHTML = "";
  filterNoResults.classList.add("d-none");

  if (allRepos.length === 0) {
    allRepos = [];
    showAlert("This user has no public repositories.");
    emptyState.classList.remove("d-none");
    return;
  }

  renderRepos(allRepos);
  updateFilterResultCount(allRepos.length, allRepos.length);
  displaySummaryStats(allRepos);
  reposSection.classList.remove("d-none");
}

function displaySummaryStats(repos) {
  const totalStars = repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  const topLanguage = getMostUsedLanguage(repos);

  summaryTotalRepos.textContent = repos.length.toLocaleString();
  summaryTotalStars.textContent = totalStars.toLocaleString();
  summaryTopLanguage.textContent = topLanguage;
  summarySection.classList.remove("d-none");
  renderLanguageChart(repos);
}

function getLanguageDistribution(repos) {
  const languageCounts = {};

  repos.forEach((repo) => {
    const language = repo.language || "Unknown";
    languageCounts[language] = (languageCounts[language] || 0) + 1;
  });

  return Object.entries(languageCounts).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
}

function getMostUsedLanguage(repos) {
  const distribution = getLanguageDistribution(repos).filter(([language]) => language !== "Unknown");
  if (distribution.length === 0) return "None";
  return distribution[0][0];
}

function getLanguageColor(language, index) {
  if (LANGUAGE_COLORS[language]) return LANGUAGE_COLORS[language];
  if (language === "Unknown") return "#8b949e";
  return FALLBACK_CHART_COLORS[index % FALLBACK_CHART_COLORS.length];
}

function getCssVariable(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function getCurrentTheme() {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  const theme = savedTheme === "light" || savedTheme === "dark" ? savedTheme : "dark";
  applyTheme(theme);
}

function toggleTheme() {
  const nextTheme = getCurrentTheme() === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  updateThemeToggle(theme);

  if (allRepos.length > 0 && languageChart) {
    renderLanguageChart(allRepos);
  }
}

function updateThemeToggle(theme) {
  const isLight = theme === "light";
  themeToggle.querySelector(".theme-icon-light").classList.toggle("d-none", isLight);
  themeToggle.querySelector(".theme-icon-dark").classList.toggle("d-none", !isLight);
  themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
  themeToggle.setAttribute("title", isLight ? "Switch to dark mode" : "Switch to light mode");
}

function renderLanguageChart(repos) {
  const distribution = getLanguageDistribution(repos);
  const labels = distribution.map(([language]) => language);
  const data = distribution.map(([, count]) => count);
  const colors = distribution.map(([language], index) => getLanguageColor(language, index));
  const chartBorder = getCssVariable("--chart-border");
  const textPrimary = getCssVariable("--text-primary");
  const textSecondary = getCssVariable("--text-secondary");
  const tooltipBg = getCssVariable("--chart-tooltip-bg");
  const tooltipBorder = getCssVariable("--chart-tooltip-border");

  if (languageChart) {
    languageChart.destroy();
  }

  languageChart = new Chart(languageChartCanvas, {
    type: "doughnut",
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: colors,
          borderColor: chartBorder,
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            color: textPrimary,
            padding: 16,
            usePointStyle: true,
            pointStyle: "circle",
          },
        },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: textPrimary,
          bodyColor: textSecondary,
          borderColor: tooltipBorder,
          borderWidth: 1,
          callbacks: {
            label(context) {
              const total = context.dataset.data.reduce((sum, value) => sum + value, 0);
              const value = context.parsed;
              const percentage = ((value / total) * 100).toFixed(1);
              return `${context.label}: ${value} (${percentage}%)`;
            },
          },
        },
      },
    },
  });

  chartSection.classList.remove("d-none");
}

function hideLanguageChart() {
  chartSection.classList.add("d-none");
  if (languageChart) {
    languageChart.destroy();
    languageChart = null;
  }
}

function filterRepos(query) {
  if (allRepos.length === 0) return;

  const normalizedQuery = query.toLowerCase();
  const filtered = normalizedQuery
    ? allRepos.filter((repo) => repo.name.toLowerCase().includes(normalizedQuery))
    : allRepos;

  renderRepos(filtered);
  updateFilterResultCount(filtered.length, allRepos.length);
  filterNoResults.classList.toggle("d-none", filtered.length > 0);
  reposGrid.classList.toggle("d-none", filtered.length === 0);
}

function renderRepos(repos) {
  reposGrid.innerHTML = "";
  repos.forEach((repo) => {
    reposGrid.appendChild(createRepoCard(repo));
  });
  reposGrid.classList.remove("d-none");
}

function updateFilterResultCount(visibleCount, totalCount) {
  if (totalCount === 0) {
    filterResultCount.textContent = "";
    return;
  }

  filterResultCount.textContent =
    visibleCount === totalCount
      ? `Showing all ${totalCount} ${totalCount === 1 ? "repository" : "repositories"}`
      : `Showing ${visibleCount} of ${totalCount} ${totalCount === 1 ? "repository" : "repositories"}`;
}

function createRepoCard(repo) {
  const col = document.createElement("div");
  col.className = "col-12 col-md-6 col-lg-4";

  const language = repo.language || "Unknown";
  const languageColor = LANGUAGE_COLORS[language] || "#8b949e";
  const description = repo.description || "No description provided.";
  const updatedDate = formatDate(repo.updated_at);

  col.innerHTML = `
    <article class="card repo-card">
      <div class="card-body">
        <h3 class="repo-name">
          <a href="${repo.html_url}" target="_blank" rel="noopener noreferrer">${escapeHtml(repo.name)}</a>
        </h3>
        <p class="repo-description">${escapeHtml(description)}</p>
        <div class="repo-meta">
          <span>
            <span class="language-dot" style="background-color: ${languageColor}"></span>
            ${escapeHtml(language)}
          </span>
          <span><i class="bi bi-star-fill"></i> ${repo.stargazers_count.toLocaleString()}</span>
          <span><i class="bi bi-diagram-3"></i> ${repo.forks_count.toLocaleString()}</span>
          <span><i class="bi bi-clock"></i> ${updatedDate}</span>
        </div>
      </div>
    </article>
  `;

  return col;
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function setLoading(isLoading) {
  fetchBtn.disabled = isLoading;
  usernameInput.disabled = isLoading;
  fetchBtn.setAttribute("aria-busy", isLoading);
  fetchBtn.querySelector(".btn-text").classList.toggle("d-none", isLoading);
  fetchBtn.querySelector(".btn-loading").classList.toggle("d-none", !isLoading);
}

function showAlert(message) {
  alertContainer.innerHTML = `
    <div class="alert alert-custom mb-4" role="alert">
      <i class="bi bi-exclamation-triangle-fill me-2"></i>${escapeHtml(message)}
    </div>
  `;
}

function clearAlert() {
  alertContainer.innerHTML = "";
}

function hideUserInfo() {
  userInfo.classList.add("d-none");
}

function hideSummary() {
  summarySection.classList.add("d-none");
  summaryTotalRepos.textContent = "0";
  summaryTotalStars.textContent = "0";
  summaryTopLanguage.textContent = "—";
  hideLanguageChart();
}

function hideRepos() {
  reposSection.classList.add("d-none");
  reposGrid.innerHTML = "";
  allRepos = [];
  repoFilterInput.value = "";
  filterResultCount.textContent = "";
  filterNoResults.classList.add("d-none");
  reposGrid.classList.remove("d-none");
}
