const dialog = document.querySelector("#demo-dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogMessage = document.querySelector("#dialog-message");
const settingsDialog = document.querySelector("#settings-dialog");
const usernameInput = document.querySelector("#settings-username");
const balanceInput = document.querySelector("#settings-balance");
const settingsStatus = document.querySelector("#settings-status");
let demoUsername = "demo_user";
let demoBalance = 16n;
let avatarPreviewUrl = null;
let liveProfile = null;
let liveAvatarUrl = null;
let demoTheme = localStorage.getItem("demo-theme") === "dark" ? "dark" : "light"; const robloxApiProxyUrl = typeof window.ROBLOX_API_PROXY_URL === "string" ? window.ROBLOX_API_PROXY_URL.trim() : ""; function createRobloxApiUrl(path) { if (!robloxApiProxyUrl) throw new Error("Roblox lookup is not configured. Set ROBLOX_API_PROXY_URL in config.js."); let proxyUrl; try { proxyUrl = new URL(robloxApiProxyUrl); } catch { throw new Error("ROBLOX_API_PROXY_URL in config.js must be a valid HTTPS URL."); } if (proxyUrl.protocol !== "https:") throw new Error("ROBLOX_API_PROXY_URL in config.js must be a valid HTTPS URL."); return new URL(path, proxyUrl.origin + "/"); } function fetchRobloxApi(path, options) { return fetch(createRobloxApiUrl(path), options); } function getFetchErrorMessage(error) { if (error instanceof TypeError && error.message === "Failed to fetch") return "Could not reach the Roblox proxy. Check its Worker URL and allowed site origin."; return error instanceof Error ? error.message : "unknown error"; }

function applyTheme(theme) {
  demoTheme = theme;
  document.body.dataset.theme = theme;
  document.documentElement.dataset.theme = theme;
  document.querySelector("#theme-toggle").checked = theme === "dark";
  document.querySelector('meta[name="theme-color"]').setAttribute("content", theme === "dark" ? "#0b0c0f" : "#ffffff");
  localStorage.setItem("demo-theme", theme);
}

applyTheme(demoTheme);

document.querySelector("#theme-toggle").addEventListener("change", (event) => {
  applyTheme(event.target.checked ? "dark" : "light");
});

function showDemoMessage(title, message) {
  dialogTitle.textContent = title;
  dialogMessage.textContent = message;
  dialog.showModal();
}

document.querySelectorAll(".package-row button, .plus-card button").forEach((button) => {
  button.addEventListener("click", () => {
    showDemoMessage("Demo only", "This is a visual preview. No payment is taken and no Robux or subscription is issued.");
  });
});

const plusCarousel = document.querySelector(".plus-cards");
const plusPlans = Array.from(plusCarousel.querySelectorAll(".plus-card"));
const previousPlanButton = document.querySelector(".carousel-prev");
const nextPlanButton = document.querySelector(".carousel-next");
const plusPlanDots = Array.from(document.querySelectorAll(".carousel-dots button"));

function getCurrentPlusPlanIndex() {
  const trackLeft = plusCarousel.getBoundingClientRect().left;
  return plusPlans.reduce((closestIndex, plan, index) => {
    const distance = Math.abs(plan.getBoundingClientRect().left - trackLeft);
    const closestDistance = Math.abs(
      plusPlans[closestIndex].getBoundingClientRect().left - trackLeft
    );
    return distance < closestDistance ? index : closestIndex;
  }, 0);
}

function updatePlusCarouselControls() {
  const currentIndex = getCurrentPlusPlanIndex();
  previousPlanButton.disabled = currentIndex === 0;
  nextPlanButton.disabled = currentIndex === plusPlans.length - 1;
  plusPlanDots.forEach((dot, index) => {
    const isCurrent = index === currentIndex;
    dot.classList.toggle("active", isCurrent);
    if (isCurrent) {
      dot.setAttribute("aria-current", "true");
    } else {
      dot.removeAttribute("aria-current");
    }
  });
}

function scrollToPlusPlan(index) {
  const plan = plusPlans[index];
  const trackLeft = plusCarousel.getBoundingClientRect().left;
  const left = plusCarousel.scrollLeft + plan.getBoundingClientRect().left - trackLeft;
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  plusCarousel.scrollTo({ left, behavior });
}

previousPlanButton.addEventListener("click", () => {
  scrollToPlusPlan(Math.max(0, getCurrentPlusPlanIndex() - 1));
});
nextPlanButton.addEventListener("click", () => {
  scrollToPlusPlan(Math.min(plusPlans.length - 1, getCurrentPlusPlanIndex() + 1));
});
plusPlanDots.forEach((dot, index) => {
  dot.addEventListener("click", () => scrollToPlusPlan(index));
});
let plusCarouselFrame = 0;
plusCarousel.addEventListener("scroll", () => {
  if (plusCarouselFrame) {
    cancelAnimationFrame(plusCarouselFrame);
  }
  plusCarouselFrame = requestAnimationFrame(() => {
    plusCarouselFrame = 0;
    updatePlusCarouselControls();
  });
});
window.addEventListener("resize", updatePlusCarouselControls);
updatePlusCarouselControls();

const sendDialog = document.querySelector("#send-dialog");
const sendSearchForm = document.querySelector("#send-search-form");
const sendUserSearch = document.querySelector("#send-user-search");
const sendSearchStatus = document.querySelector("#send-search-status");
const retrySendSearch = document.querySelector("#retry-send-search");
const sendResultsHeading = document.querySelector("#send-results-heading");
const sendResults = document.querySelector("#send-results");
const sendSearchStep = document.querySelector("#send-search-step");
const sendAmountStep = document.querySelector("#send-amount-step");
const sendConfirmStep = document.querySelector("#send-confirm-step");
const sendSuccessStep = document.querySelector("#send-success-step");
const sendModalBack = document.querySelector("#send-modal-back");
const sendAmountInput = document.querySelector("#send-selected-amount");
let sendSearchController = null;
let sendSearchTimer = 0;
let sendSearchInFlightQuery = "";
let sendLastSuccessfulQuery = "";
let selectedSendUser = null;
let sendRobuxAmount = "0";
let sendAvatarUrls = new Map();
const compactSendAmountFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function setSendStep(step) {
  sendSearchStep.hidden = step !== "search";
  sendAmountStep.hidden = step !== "amount";
  sendConfirmStep.hidden = step !== "confirm";
  sendSuccessStep.hidden = step !== "success";
  sendDialog.dataset.step = step;
  sendDialog.setAttribute("aria-labelledby", "send-dialog-title");
  sendModalBack.hidden = step === "search" || step === "success";
  sendModalBack.setAttribute("aria-label", step === "confirm" ? "Back to amount" : "Back to search");
}

function updateDemoBalanceDisplays() {
  const formattedBalance = demoBalance.toLocaleString("en-US");
  const compactBalance = demoBalance >= 1_000_000n
    ? `${compactSendAmountFormatter.format(demoBalance)}+`
    : formattedBalance;
  document.querySelector("#balance-pill").textContent = compactBalance;
  document.querySelector("#balance").textContent = compactBalance;
  document.querySelector("#send-current-balance").textContent = formattedBalance;
}

function setSendRecipientAvatar(url) {
  const avatarUrl = safeRobloxAvatarUrl(url);
  ["amount", "confirm"].forEach((step) => {
    const image = document.querySelector(`#send-${step}-avatar`);
    const fallback = document.querySelector(`#send-${step}-avatar-fallback`);
    if (avatarUrl) {
      image.src = avatarUrl;
      image.hidden = false;
      fallback.hidden = true;
    } else {
      image.removeAttribute("src");
      image.hidden = true;
      fallback.hidden = false;
    }
  });
}

function updateSendAmount() {
  const amountValue = BigInt(sendRobuxAmount || "0");
  const amount = amountValue.toLocaleString("en-US");
  const compactAmount = amountValue >= 1_000_000n
    ? compactSendAmountFormatter.format(amountValue)
    : amount;
  sendAmountInput.value = document.activeElement === sendAmountInput ? sendRobuxAmount : compactAmount;
  sendAmountInput.style.width = `${Math.min(Math.max(sendAmountInput.value.length, 1), 15)}ch`;
  document.querySelector("#send-selected-amount-display").textContent = compactAmount;
  document.querySelector("#send-confirm-amount").textContent = amount;
  document.querySelectorAll("[data-send-amount]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.sendAmount === sendRobuxAmount));
  });
}

function selectSendRecipient(user) {
  selectedSendUser = user;
  sendRobuxAmount = "0";
  const displayName = user.displayName || user.name;
  document.querySelector("#send-amount-recipient").textContent = displayName;
  const confirmName = document.querySelector("#send-confirm-name");
  confirmName.replaceChildren(document.createTextNode(displayName));
  if (user.hasVerifiedBadge) {
    const badge = document.createElement("img");
    badge.className = "send-confirm-badge";
    badge.src = "assets/verified-badge.png";
    badge.alt = "Verified Roblox account";
    confirmName.append(badge);
  }
  document.querySelector("#send-confirm-username").textContent = `@${user.name}`;
  document.querySelector("#send-recipient-joined").hidden = true;
  document.querySelector("#send-recipient-joined").textContent = "";
  document.querySelector("#send-profile-status").textContent = "";
  document.querySelector("#send-demo-send-status").textContent = "";
  document.querySelector("#send-demo-send-status").classList.remove("is-error");
  setSendRecipientAvatar(sendAvatarUrls.get(user.id));
  updateSendAmount();
  setSendStep("amount");
  document.querySelector("#send-amount-heading").focus();
  loadSendRecipientJoinDate(user);
}

async function loadSendRecipientJoinDate(user) {
  const status = document.querySelector("#send-profile-status");
  try {
    const response = await fetchRobloxApi(`/v1/users/${encodeURIComponent(user.id)}`);
    if (!response.ok) {
      throw new Error(`Roblox profile lookup returned HTTP ${response.status}.`);
    }
    const profile = await response.json();
    if (selectedSendUser !== user) return;
    const joinedYear = profile && typeof profile.created === "string"
      ? new Date(profile.created).getFullYear()
      : NaN;
    if (Number.isFinite(joinedYear)) {
      const joined = document.querySelector("#send-recipient-joined");
      joined.textContent = `Joined in ${joinedYear}`;
      joined.hidden = false;
      status.textContent = "";
    } else {
      status.textContent = "Roblox did not provide a public join date.";
    }
  } catch (error) {
    if (selectedSendUser !== user) return;
    status.textContent = `Public profile details could not be loaded: ${error instanceof Error ? error.message : "unknown error"}`;
  }
}

function resetSendSearch() {
  window.clearTimeout(sendSearchTimer);
  sendSearchTimer = 0;
  sendSearchController?.abort();
  sendSearchController = null;
  sendSearchInFlightQuery = "";
  sendUserSearch.value = "";
  sendSearchStatus.textContent = "";
  retrySendSearch.hidden = true;
  sendResultsHeading.textContent = "";
  sendResults.replaceChildren();
  selectedSendUser = null;
  sendRobuxAmount = "0";
  sendAvatarUrls = new Map();
  setSendRecipientAvatar(null);
  document.querySelector("#send-profile-status").textContent = "";
  document.querySelector("#send-demo-send-status").textContent = "";
  document.querySelector("#send-demo-send-status").classList.remove("is-error");
  document.querySelector("#send-recipient-joined").hidden = true;
  updateSendAmount();
  setSendStep("search");
}

function openSendDialog() {
  resetSendSearch();
  updateDemoBalanceDisplays();
  sendDialog.showModal();
  sendUserSearch.focus();
}

function renderSendResults(users) {
  const results = document.createDocumentFragment();
  const avatars = new Map();
  users.forEach((user) => {
    const displayName = user.displayName || user.name;
    const item = document.createElement("li");
    const button = document.createElement("button");
    const avatar = document.createElement("span");
    const fallback = document.createElement("span");
    const copy = document.createElement("span");
    const nameRow = document.createElement("span");
    const displayNameElement = document.createElement("strong");
    const usernameElement = document.createElement("span");

    button.type = "button";
    button.className = "send-result-button";
    button.dataset.username = user.name;
    button.setAttribute("aria-pressed", "false");
    avatar.className = "send-result-avatar";
    fallback.setAttribute("aria-hidden", "true");
    fallback.textContent = displayName.charAt(0).toUpperCase();
    avatar.append(fallback);
    avatars.set(user.id, avatar);

    copy.className = "send-result-copy";
    nameRow.className = "send-result-name";
    displayNameElement.textContent = displayName;
    nameRow.append(displayNameElement);
    if (user.hasVerifiedBadge) {
      const badge = document.createElement("img");
      badge.className = "send-verified-badge";
      badge.src = "assets/verified-badge.png";
      badge.alt = "Verified account";
      nameRow.append(badge);
    }
    usernameElement.textContent = `@${user.name}`;
    copy.append(nameRow, usernameElement);
    button.append(avatar, copy);
    button.addEventListener("click", () => {
      sendResults.querySelectorAll(".send-result-button").forEach((result) => {
        result.setAttribute("aria-pressed", String(result === button));
      });
      sendSearchStatus.textContent = "";
      selectSendRecipient(user);
    });
    item.append(button);
    results.append(item);
  });
  sendResults.replaceChildren(results);
  sendAvatarUrls = new Map();
  return avatars;
}

function safeRobloxAvatarUrl(url) {
  return typeof url === "string" && url.startsWith("https://tr.rbxcdn.com/") ? url : null;
}

async function searchRobloxUsers(query) {
  if (sendSearchController && sendSearchInFlightQuery === query) {
    return;
  }
  if (sendSearchController) {
    sendSearchController.abort();
  }
  const controller = new AbortController();
  sendSearchController = controller;
  sendSearchInFlightQuery = query;
  sendResults.replaceChildren();
  sendResultsHeading.textContent = "";
  sendSearchStatus.textContent = "Searching public Roblox profiles…";
  retrySendSearch.hidden = true;

  try {
    const searchUrl = createRobloxApiUrl("/v1/users/search");
    searchUrl.searchParams.set("keyword", query);
    searchUrl.searchParams.set("limit", "25");
    const response = await fetch(searchUrl, { signal: controller.signal });
    let payload;
    let usedExactUsernameFallback = false;
    if (response.status === 429) {
      usedExactUsernameFallback = true;
      sendLastSuccessfulQuery = "";
      sendSearchStatus.textContent = "Search is busy. Checking for an exact username…";
      const lookupResponse = await fetchRobloxApi("/v1/usernames/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usernames: [query], excludeBannedUsers: true }),
        signal: controller.signal
      });
      if (!lookupResponse.ok) {
        throw new Error(`Roblox search returned HTTP 429; exact username lookup returned HTTP ${lookupResponse.status}.`);
      }
      const lookupPayload = await lookupResponse.json();
      if (!lookupPayload || !Array.isArray(lookupPayload.data)) {
        throw new Error("Roblox returned an invalid username-lookup response.");
      }
      const exactUser = lookupPayload.data.find((user) =>
        user && Number.isSafeInteger(user.id) && typeof user.name === "string"
      );
      if (!exactUser) {
        sendSearchStatus.textContent = "Roblox is temporarily limiting searches. Try again shortly or enter an exact username.";
        retrySendSearch.hidden = false;
        return;
      }
      payload = { data: [exactUser] };
    } else {
      if (!response.ok) {
        throw new Error(`Roblox user search returned HTTP ${response.status}.`);
      }
      payload = await response.json();
    }
    if (!payload || !Array.isArray(payload.data)) {
      throw new Error("Roblox returned an invalid user-search response.");
    }
    let users = payload.data.filter((user) =>
      user && Number.isSafeInteger(user.id) && typeof user.name === "string"
    );
    if (controller.signal.aborted) return;
    if (users.length === 0) {
      sendSearchStatus.textContent = "No public Roblox users found.";
      return;
    }

    sendLastSuccessfulQuery = usedExactUsernameFallback ? "" : query.toLowerCase();
    const avatars = renderSendResults(users);
    sendResultsHeading.textContent = `People (${users.length})`;
    sendSearchStatus.textContent = usedExactUsernameFallback
      ? "Roblox is limiting broad search; showing the exact match only."
      : "";
    retrySendSearch.hidden = !usedExactUsernameFallback;
    const thumbnailUrl = createRobloxApiUrl("/v1/users/avatar-headshot");
    thumbnailUrl.searchParams.set("userIds", users.map((user) => user.id).join(","));
    thumbnailUrl.searchParams.set("size", "48x48");
    thumbnailUrl.searchParams.set("format", "Png");
    thumbnailUrl.searchParams.set("isCircular", "false");

    try {
      const thumbnailResponse = await fetch(thumbnailUrl, { signal: controller.signal });
      if (!thumbnailResponse.ok) {
        throw new Error(`Roblox avatar lookup returned HTTP ${thumbnailResponse.status}.`);
      }
      const thumbnailPayload = await thumbnailResponse.json();
      if (!thumbnailPayload || !Array.isArray(thumbnailPayload.data)) {
        throw new Error("Roblox returned an invalid avatar response.");
      }
      thumbnailPayload.data.forEach((entry) => {
        const avatar = entry && avatars.get(entry.targetId);
        const avatarUrl = safeRobloxAvatarUrl(entry && entry.imageUrl);
        if (!avatar || !avatarUrl) return;
        sendAvatarUrls.set(entry.targetId, avatarUrl);
        const image = document.createElement("img");
        image.src = avatarUrl;
        image.alt = "";
        image.addEventListener("error", () => image.remove(), { once: true });
        avatar.append(image);
        if (selectedSendUser && selectedSendUser.id === entry.targetId) {
          setSendRecipientAvatar(avatarUrl);
        }
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      const selectedUsername = sendResults.querySelector('.send-result-button[aria-pressed="true"]')?.dataset.username;
      const messages = [];
      if (selectedUsername) {
        messages.push(`Selected @${selectedUsername}. This demo cannot send Robux.`);
      }
      messages.push(`Profile pictures could not be loaded: ${error instanceof Error ? error.message : "unknown error"}`);
      sendSearchStatus.textContent = messages.join(" ");
    }
  } catch (error) {
    if (controller.signal.aborted) return;
    sendSearchStatus.textContent = `Search failed: ${getFetchErrorMessage(error)}`;
    retrySendSearch.hidden = false;
  } finally {
    if (sendSearchController === controller) {
      sendSearchController = null;
      sendSearchInFlightQuery = "";
    }
  }
}

function scheduleRobloxUserSearch() {
  window.clearTimeout(sendSearchTimer);
  sendSearchController?.abort();
  sendSearchController = null;
  sendSearchInFlightQuery = "";
  sendResults.replaceChildren();
  retrySendSearch.hidden = true;
  sendResultsHeading.textContent = "";
  const query = sendUserSearch.value.trim();

  if (!query) {
    sendSearchStatus.textContent = "";
    return;
  }
  if (query.length < 3) {
    sendSearchStatus.textContent = "Enter at least 3 characters to search.";
    return;
  }

  sendSearchStatus.textContent = "";
  sendSearchTimer = window.setTimeout(() => {
    sendSearchTimer = 0;
    searchRobloxUsers(query);
  }, 400);
}

document.querySelector("#send-btn").addEventListener("click", openSendDialog);
document.querySelector("#close-send-dialog").addEventListener("click", () => sendDialog.close());
document.querySelector("#send-amount-edit").addEventListener("click", () => sendAmountInput.focus());
sendModalBack.addEventListener("click", () => {
  const step = sendConfirmStep.hidden ? "search" : "amount";
  setSendStep(step);
  if (step === "search") {
    sendUserSearch.focus();
  } else {
    document.querySelector("#send-amount-heading").focus();
  }
});
sendAmountInput.addEventListener("focus", () => {
  sendAmountInput.value = sendRobuxAmount;
  sendAmountInput.select();
  sendAmountInput.style.width = `${Math.min(Math.max(sendAmountInput.value.length, 1), 15)}ch`;
});
sendAmountInput.addEventListener("click", () => sendAmountInput.select());
sendAmountInput.addEventListener("input", () => {
  sendRobuxAmount = sendAmountInput.value.replace(/\D/g, "");
  updateSendAmount();
});
sendAmountInput.addEventListener("blur", () => {
  if (!sendRobuxAmount) {
    sendRobuxAmount = "0";
  }
  updateSendAmount();
});
document.querySelectorAll("[data-send-amount]").forEach((button) => {
  button.addEventListener("click", () => {
    sendRobuxAmount = button.dataset.sendAmount;
    updateSendAmount();
  });
});
document.querySelector("#send-next-step").addEventListener("click", () => {
  updateSendAmount();
  const status = document.querySelector("#send-demo-send-status");
  status.textContent = "";
  status.classList.remove("is-error");
  setSendStep("confirm");
  document.querySelector("#send-confirm-heading").focus();
});
document.querySelector("#send-edit-amount").addEventListener("click", () => {
  setSendStep("amount");
  document.querySelector("#send-amount-heading").focus();
});
document.querySelector("#send-demo-submit").addEventListener("click", () => {
  const status = document.querySelector("#send-demo-send-status");
  const amount = BigInt(sendRobuxAmount || "0");
  if (amount === 0n) {
    status.classList.add("is-error");
    status.textContent = "Enter an amount greater than 0 Robux.";
    return;
  }
  if (amount > demoBalance) {
    status.classList.add("is-error");
    status.textContent = "Not enough demo Robux. No Robux was sent or deducted.";
    return;
  }
  demoBalance -= amount;
  updateDemoBalanceDisplays();
  document.querySelector("#send-success-amount").textContent = amount.toLocaleString("en-US");
  status.textContent = "";
  status.classList.remove("is-error");
  setSendStep("success");
  document.querySelector("#send-success-heading").focus();
});
document.querySelector("#send-success-ok").addEventListener("click", () => sendDialog.close());
sendDialog.addEventListener("close", resetSendSearch);
sendDialog.addEventListener("click", (event) => {
  if (event.target === sendDialog) {
    sendDialog.close();
  }
});
sendUserSearch.addEventListener("input", scheduleRobloxUserSearch);
retrySendSearch.addEventListener("click", () => {
  const query = sendUserSearch.value.trim();
  if (query.length >= 3) {
    searchRobloxUsers(query);
  }
});
sendSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  window.clearTimeout(sendSearchTimer);
  sendSearchTimer = 0;
  const query = sendUserSearch.value.trim();
  if (query.length < 3) {
    scheduleRobloxUserSearch();
    return;
  }
  if (query.toLowerCase() === sendLastSuccessfulQuery && sendResults.children.length > 0) {
    return;
  }
  searchRobloxUsers(query);
});

function openSettings() {
  usernameInput.value = demoUsername;
  balanceInput.value = String(demoBalance);
  settingsStatus.textContent = "";
  settingsDialog.showModal();
}

function showPreviewAvatar(url) {
  const image = document.querySelector("#settings-avatar-img");
  const initials = document.querySelector("#settings-avatar");
  image.onerror = () => {
    image.hidden = true;
    initials.hidden = false;
  };
  if (url) {
    image.src = url;
    image.hidden = false;
    initials.hidden = true;
  } else {
    image.removeAttribute("src");
    image.hidden = true;
    initials.hidden = false;
    initials.textContent = usernameInput.value.trim().charAt(0).toUpperCase() || "A";
  }
}

function resetProfilePreview(username) {
  const previewName = document.querySelector("#settings-preview-name");
  previewName.textContent = username;
  document.querySelector("#settings-preview-handle").textContent = `@${username} · Not fetched`;
  document.querySelector(".profile-preview em").textContent = "Public profile preview only";
  showPreviewAvatar(avatarPreviewUrl);
}

function setProfilePreview(profile, avatarUrl) {
  const previewName = document.querySelector("#settings-preview-name");
  previewName.replaceChildren(document.createTextNode(profile.displayName || profile.name));
  if (profile.hasVerifiedBadge) {
    const badge = document.createElement("img");
    badge.className = "verified-check";
    badge.src = "assets/verified-badge.png";
    badge.alt = "Verified Roblox account";
    previewName.append(badge);
  }
  const joinedYear = profile.created ? new Date(profile.created).getFullYear() : null;
  document.querySelector("#settings-preview-handle").textContent =
    `@${profile.name}${joinedYear ? ` · Joined ${joinedYear}` : ""}`;
  const description = (profile.description || "").trim();
  document.querySelector(".profile-preview em").textContent =
    description ? description.slice(0, 120) : "Public Roblox profile · Preview only";
  showPreviewAvatar(avatarUrl);
}

document.querySelector("#open-settings").addEventListener("click", openSettings);
document.querySelector("#settings-close").addEventListener("click", () => settingsDialog.close());
document.querySelector("#cancel-settings").addEventListener("click", () => settingsDialog.close());

document.querySelectorAll("[data-settings-tab]").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll("[data-settings-tab]").forEach((otherTab) => {
      const selected = otherTab === tab;
      otherTab.classList.toggle("selected", selected);
      otherTab.setAttribute("aria-selected", String(selected));
      document.querySelector(`#${otherTab.getAttribute("aria-controls")}`).hidden = !selected;
    });
  });
});

usernameInput.addEventListener("input", () => {
  liveProfile = null;
  liveAvatarUrl = null;
  resetProfilePreview(usernameInput.value.trim() || "demo_user");
  document.querySelector("#profile-message").textContent =
    "Username changed. Fetch Live to load its public Roblox profile.";
});

document.querySelector("#fetch-profile").addEventListener("click", async (event) => {
  if (!usernameInput.reportValidity()) return;

  const username = usernameInput.value.trim();
  const fetchButton = event.currentTarget;
  const profileMessage = document.querySelector("#profile-message");
  fetchButton.disabled = true;
  profileMessage.textContent = "Looking up public Roblox profile…";

  try {
    const lookupResponse = await fetchRobloxApi("/v1/usernames/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: true })
    });
    if (!lookupResponse.ok) {
      throw new Error(`Roblox username lookup returned HTTP ${lookupResponse.status}.`);
    }

    const lookupResult = await lookupResponse.json();
    const match = lookupResult.data && lookupResult.data[0];
    if (!match) {
      liveProfile = null;
      liveAvatarUrl = null;
      resetProfilePreview(username);
      profileMessage.textContent = "No public Roblox user was found with that username.";
      return;
    }

    const [profileResponse, thumbnailResponse] = await Promise.all([
      fetchRobloxApi(`/v1/users/${encodeURIComponent(match.id)}`),
      fetchRobloxApi(`/v1/users/avatar-headshot?userIds=${encodeURIComponent(match.id)}&size=150x150&format=Png&isCircular=false`)
    ]);
    if (!profileResponse.ok) {
      throw new Error(`Roblox profile lookup returned HTTP ${profileResponse.status}.`);
    }

    const profile = await profileResponse.json();
    liveProfile = {
      ...profile,
      name: match.name,
      displayName: match.displayName || profile.displayName,
      hasVerifiedBadge: match.hasVerifiedBadge
    };

    let avatarUrl = null;
    if (thumbnailResponse.ok) {
      const thumbnailResult = await thumbnailResponse.json();
      const candidate = thumbnailResult.data && thumbnailResult.data[0] && thumbnailResult.data[0].imageUrl;
      if (candidate) {
        const parsedUrl = new URL(candidate);
        if (parsedUrl.protocol === "https:" && parsedUrl.hostname === "tr.rbxcdn.com") {
          avatarUrl = parsedUrl.href;
        }
      }
    }
    liveAvatarUrl = avatarUrl;
    setProfilePreview(liveProfile, liveAvatarUrl || avatarPreviewUrl);
    profileMessage.textContent = avatarUrl
      ? "Live public profile loaded from Roblox. Changes here only affect this demo."
      : "Live public profile loaded. Roblox did not return an avatar image.";
  } catch (error) {
    liveProfile = null;
    liveAvatarUrl = null;
    resetProfilePreview(username);
    profileMessage.textContent = `Roblox lookup failed: ${getFetchErrorMessage(error)}`;
  } finally {
    fetchButton.disabled = false;
  }
});

document.querySelector("#friend-search-button").addEventListener("click", () => {
  const search = document.querySelector("#friend-search").value.trim();
  document.querySelector("#friend-message").textContent = search
    ? "No live search is connected. No friend request was sent."
    : "Enter a demo username to preview the search field.";
});

document.querySelectorAll("[data-balance]").forEach((preset) => {
  preset.addEventListener("click", () => {
    balanceInput.value = preset.dataset.balance;
  });
});

document.querySelector("#settings-avatar-file").addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (!file) return;
  if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
  avatarPreviewUrl = URL.createObjectURL(file);
  showPreviewAvatar(avatarPreviewUrl);
});

document.querySelector("#save-settings").addEventListener("click", () => {
  if (!usernameInput.reportValidity() || !balanceInput.reportValidity()) return;

  const nextUsername = usernameInput.value.trim();
  const balanceValue = balanceInput.value.trim();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(nextUsername) || !/^[0-9]+$/.test(balanceValue)) {
    settingsStatus.textContent = "Enter a valid demo username and a whole-number balance of 0 or more.";
    return;
  }
  const nextBalance = BigInt(balanceValue);

  demoUsername = liveProfile && liveProfile.name.toLowerCase() === nextUsername.toLowerCase()
    ? liveProfile.name
    : nextUsername;
  demoBalance = nextBalance;
  updateDemoBalanceDisplays();
  if (liveProfile) {
    setProfilePreview(liveProfile, liveAvatarUrl || avatarPreviewUrl);
  } else {
    resetProfilePreview(demoUsername);
    document.querySelector("#settings-preview-handle").textContent = `@${demoUsername} · Demo account`;
  }
  document.querySelector(".profile strong").textContent = demoUsername;
  document.querySelector(".profile small").textContent = `@${demoUsername}`;
  settingsStatus.textContent = "Demo settings updated.";
  settingsDialog.close();
});
