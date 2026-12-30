(() => {
  const STORAGE_KEY = "mixed-rss-reader.sources.v1";
  const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  const updateDayOf = item => Number.isInteger(item?.update_day) && item.update_day >= 0 && item.update_day <= 6 ? item.update_day : 0;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const root = $("[data-rss-reader]");
  const toast = (message, error = false) => {
    const node = document.createElement("div");
    node.className = `toast${error ? " error" : ""}`;
    node.textContent = message;
    $("[data-toasts]").append(node);
    setTimeout(() => node.remove(), 3200);
  };
  const copyText = async (value) => {
    try { await navigator.clipboard.writeText(value); }
    catch {
      const area = document.createElement("textarea"); area.value = value;
      document.body.append(area); area.select(); document.execCommand("copy"); area.remove();
    }
  };
  const safeSources = () => {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(value) ? value.filter(item => item && item.id && item.title && item.rss_url).map(item => ({...item, completed: item.completed === true})) : [];
    } catch { return []; }
  };
  let sources = safeSources(), editingId = null, items = [], feedFormat = "";
  let loadedSourceId = null, loadingSourceId = null, requestVersion = 0, sourcePage = 1;
  const sourceList = $("[data-source-list]", root);
  const titleInput = $("[data-source-title]", root), urlInput = $("[data-source-url]", root);
  const updateDayInput = $("[data-source-update-day]", root), updateDayFilter = $("[data-update-day-filter]", root);
  const list = $("[data-reader-list]", root), results = $("[data-results]", root);
  const statusFilter = $("[data-status-filter]", root);
  const sourceSearch = $("[data-source-search]", root), pageSize = $("[data-page-size]", root);
  const sourceForm = $("[data-source-form]", root), addButton = $("[data-source-add]", root);
  const readerStatus = $("[data-reader-status]", root);
  const filteredSources = () => {
    const query = sourceSearch.value.trim().toLocaleLowerCase();
    return sources.filter(item =>
      (updateDayFilter.value === "" || updateDayOf(item) === Number(updateDayFilter.value)) &&
      (statusFilter.value === "" || item.completed === (statusFilter.value === "completed")) &&
      (!query || `${item.title}\n${item.rss_url}`.toLocaleLowerCase().includes(query))
    );
  };
  const persist = nextSources => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSources)); }
    catch { toast("保存失败，请检查浏览器存储空间或权限后重试", true); return false; }
    sources = nextSources;
    return true;
  };
  const clearReader = () => {
    requestVersion += 1;
    loadedSourceId = null; loadingSourceId = null; items = []; feedFormat = "";
    list.replaceChildren(); results.classList.add("is-hidden");
    updateSelection();
    readerStatus.textContent = "尚未读取订阅，点击列表中的“读取”查看 RSS 内容。";
  };
  const resetForm = () => {
    editingId = null; titleInput.value = ""; urlInput.value = ""; updateDayInput.value = "0";
    $("[data-source-save]", root).textContent = "添加地址";
    sourceForm.classList.add("is-hidden"); addButton.setAttribute("aria-expanded", "false");
  };
  const editSource = item => {
    editingId = item.id; titleInput.value = item.title; urlInput.value = item.rss_url; updateDayInput.value = String(updateDayOf(item));
    $("[data-source-save]", root).textContent = "保存修改";
    sourceForm.classList.remove("is-hidden"); addButton.setAttribute("aria-expanded", "true"); titleInput.focus();
  };
  const renderSources = () => {
    sourceList.replaceChildren();
    const visibleSources = filteredSources(), size = Number(pageSize.value);
    const pageCount = Math.max(1, Math.ceil(visibleSources.length / size));
    sourcePage = Math.max(1, Math.min(sourcePage, pageCount));
    visibleSources.slice((sourcePage - 1) * size, sourcePage * size).forEach(item => {
      const row = document.createElement("div"); row.className = "source-item";
      row.classList.toggle("is-reading", item.id === loadedSourceId);
      const info = document.createElement("div"); info.className = "source-info";
      const title = document.createElement("strong"); title.textContent = item.title;
      const url = document.createElement("span"); url.textContent = item.rss_url; url.title = item.rss_url; info.append(title, url);
      const weekday = document.createElement("span"); weekday.className = "source-weekday"; weekday.textContent = WEEKDAYS[updateDayOf(item)];
      const status = document.createElement("span"); status.className = item.completed ? "source-status completed" : "source-status"; status.textContent = item.completed ? "已完结" : "追更中";
      const actions = document.createElement("div"); actions.className = "source-actions";
      const read = document.createElement("button"); read.type = "button"; read.className = "button button-secondary";
      read.textContent = loadingSourceId === item.id ? "读取中…" : "读取"; read.disabled = loadingSourceId === item.id; read.onclick = () => loadSource(item.id);
      const edit = document.createElement("button"); edit.type = "button"; edit.className = "button button-ghost"; edit.textContent = "编辑"; edit.onclick = () => editSource(item);
      const complete = document.createElement("button"); complete.type = "button"; complete.className = "button button-ghost";
      complete.textContent = item.completed ? "恢复追更" : "标记完结";
      complete.onclick = () => {
        if (!persist(sources.map(value => value.id === item.id ? {...value, completed: !value.completed} : value))) return;
        renderSources(); toast(item.completed ? "已恢复追更" : "已标记完结");
      };
      const more = document.createElement("details"); more.className = "source-more";
      const summary = document.createElement("summary"); summary.textContent = "更多";
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "button button-ghost danger"; remove.textContent = "删除订阅";
      remove.onclick = () => {
        if (!confirm(`确定删除“${item.title}”吗？`)) return;
        if (!persist(sources.filter(value => value.id !== item.id))) return;
        if (editingId === item.id) resetForm();
        if (loadedSourceId === item.id || loadingSourceId === item.id) clearReader();
        renderSources(); toast("RSS 地址已删除");
      };
      more.append(summary, remove); actions.append(read, edit, complete, more); row.append(info, weekday, status, actions); sourceList.append(row);
    });
    if (!visibleSources.length) {
      const empty = document.createElement("div"); empty.className = "empty source-empty";
      empty.textContent = sources.length ? "当前筛选条件下暂无订阅。" : "还没有订阅，点击“添加订阅”开始追更。"; sourceList.append(empty);
    }
    const start = visibleSources.length ? (sourcePage - 1) * size + 1 : 0;
    $("[data-source-count]", root).textContent = `共 ${visibleSources.length} 条 · 当前 ${start}–${Math.min(sourcePage * size, visibleSources.length)} 条`;
    $("[data-page-prev]", root).disabled = sourcePage === 1;
    $("[data-page-next]", root).disabled = sourcePage === pageCount;
    const pages = $("[data-page-numbers]", root); pages.replaceChildren();
    const numbers = [...new Set([1, sourcePage - 1, sourcePage, sourcePage + 1, pageCount])].filter(value => value >= 1 && value <= pageCount).sort((a, b) => a - b);
    numbers.forEach((number, index) => {
      if (index && number - numbers[index - 1] > 1) { const gap = document.createElement("span"); gap.textContent = "…"; pages.append(gap); }
      const button = document.createElement("button"); button.type = "button"; button.className = "button button-ghost"; button.textContent = number;
      button.setAttribute("aria-label", `第 ${number} 页`);
      if (number === sourcePage) button.setAttribute("aria-current", "page");
      button.onclick = () => { sourcePage = number; renderSources(); }; pages.append(button);
    });
  };
  const firstText = (node, selectors) => {
    for (const selector of selectors) { const value = node.querySelector(selector)?.textContent?.trim(); if (value) return value; }
    return "";
  };
  const linkValue = (node, rel) => {
    const links = [...node.querySelectorAll("link")];
    const match = links.find(link => !rel || (link.getAttribute("rel") || "alternate") === rel);
    return match?.getAttribute("href") || match?.textContent?.trim() || "";
  };
  const mikanPathHash = (value, pattern) => {
    if (!/^https?:\/\//i.test(value)) return "";
    try {
      return new URL(value).pathname.match(pattern)?.[1].toLowerCase() || "";
    } catch { return ""; }
  };
  const mikanMagnet = (link, enclosure) => {
    const hash = mikanPathHash(link, /^\/Home\/Episode\/([a-f0-9]{40})\/?$/i);
    if (!hash || hash !== mikanPathHash(enclosure, /^\/Download\/[0-9]{8}\/([a-f0-9]{40})\.torrent$/i)) return "";
    return `magnet:?xt=urn:btih:${hash}`;
  };
  const downloadLinks = (node, link, isAtom) => {
    const enclosure = node.querySelector('enclosure[url]:not([url=""])')?.getAttribute("url");
    const atom = node.querySelector('link[rel="enclosure"]')?.getAttribute("href");
    const candidates = [firstText(node, ["magnetURI", "magnet", "torrent"]), linkValue(node, "enclosure"), link];
    const torrentUrl = enclosure || atom || candidates.find(value => /^magnet:|\.torrent(?:$|\?)/i.test(value)) || "";
    const generated = !isAtom && enclosure ? mikanMagnet(link, enclosure) : "";
    const magnetUrl = generated || [torrentUrl, ...candidates].find(value => /^magnet:/i.test(value)) || "";
    return { torrentUrl, magnetUrl };
  };
  const parseFeed = xml => {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("RSS XML 解析失败");
    const isAtom = !!doc.querySelector("feed");
    const nodes = [...doc.querySelectorAll(isAtom ? "entry" : "item")];
    const title = firstText(doc, isAtom ? ["feed > title"] : ["channel > title", "rss > title"]);
    const parsed = nodes.map(node => {
      const link = linkValue(node, "alternate");
      const { torrentUrl, magnetUrl } = downloadLinks(node, link, isAtom);
      return {
        title: firstText(node, ["title"]) || "未命名资源",
        description: firstText(node, ["description", "summary", "content"]),
        detailUrl: link || firstText(node, ["link", "guid"]),
        torrentUrl, magnetUrl,
        publishedAt: firstText(node, ["pubDate", "published", "updated", "date"]),
        type: /^magnet:/i.test(torrentUrl) ? "Magnet" : torrentUrl ? "Torrent" : ""
      };
    });
    return { title, items: parsed, format: isAtom ? "Atom" : "RSS" };
  };
  const selectedLinks = () => {
    const checked = $$("[data-select]:checked", list);
    return {
      urls: checked.map(node => node.value),
      magnets: checked.map(node => node.dataset.magnet).filter(Boolean)
    };
  };
  const updateSelection = () => {
    const { urls, magnets } = selectedLinks();
    $("[data-copy-selected]", root).textContent = urls.length ? `复制已选链接（${urls.length}）` : "复制已选链接";
    const copyMagnets = $("[data-copy-selected-magnets]", root);
    copyMagnets.textContent = magnets.length ? `复制已选磁力链接（${magnets.length}）` : "复制已选磁力链接";
    copyMagnets.disabled = !magnets.length;
    $("[data-clear-selected]", root).disabled = !urls.length;
  };
  const copyButton = (label, url, message) => {
    const button = document.createElement("button");
    button.type = "button"; button.className = "button button-secondary"; button.textContent = label;
    button.onclick = async () => { await copyText(url); toast(message); };
    return button;
  };
  const renderItems = query => {
    list.replaceChildren(); const folded = (query || "").trim().toLocaleLowerCase();
    const visible = items.filter(item => !folded || `${item.title}\n${item.description}`.toLocaleLowerCase().includes(folded));
    visible.forEach(item => {
      const card = document.createElement("article"); card.className = "reader-item";
      const check = document.createElement("input"); check.type = "checkbox"; check.dataset.select = ""; check.value = item.torrentUrl; check.disabled = !item.torrentUrl; check.setAttribute("aria-label", `选择 ${item.title}`); check.onchange = updateSelection;
      if (item.magnetUrl) check.dataset.magnet = item.magnetUrl;
      const body = document.createElement("div"); const title = document.createElement("h3"); title.textContent = item.title;
      const tags = document.createElement("div"); tags.className = "tags"; if (item.type) { const tag = document.createElement("span"); tag.textContent = item.type; tags.append(tag); }
      const description = document.createElement("p"); description.className = "description"; description.textContent = item.description;
      const meta = document.createElement("div"); meta.className = "meta";
      if (item.publishedAt) { const date = new Date(item.publishedAt); const time = document.createElement("time"); time.textContent = Number.isNaN(date.valueOf()) ? item.publishedAt : new Intl.DateTimeFormat("zh-CN", {dateStyle:"medium", timeStyle:"short", timeZone:"Asia/Shanghai"}).format(date); meta.append(time); }
      body.append(title, tags, description, meta);
      const actions = document.createElement("div"); actions.className = "item-actions";
      if (/^https?:\/\//i.test(item.detailUrl)) { const detail = document.createElement("a"); detail.className = "button button-ghost"; detail.href = item.detailUrl; detail.target = "_blank"; detail.rel = "noopener noreferrer"; detail.textContent = "详情页"; actions.append(detail); }
      if (item.torrentUrl) actions.append(copyButton("复制链接", item.torrentUrl, "下载链接已复制"));
      if (item.magnetUrl) actions.append(copyButton("复制磁力链接", item.magnetUrl, "磁力链接已复制"));
      card.append(check, body, actions); list.append(card);
    });
    $("[data-empty]", root).classList.toggle("is-hidden", visible.length > 0);
    $("[data-count]", root).textContent = `${feedFormat} · ${visible.length} / ${items.length} 条`;
    updateSelection();
  };
  $("[data-source-form]", root).onsubmit = event => {
    event.preventDefault(); const title = titleInput.value.trim(), rss_url = urlInput.value.trim(), update_day = Number(updateDayInput.value);
    let parsed; try { parsed = new URL(rss_url); } catch { toast("请输入有效的 RSS 地址", true); return; }
    if (parsed.protocol !== "https:") { toast("RSS 地址必须使用 HTTPS", true); return; }
    const wasEditing = Boolean(editingId);
    const selectedId = editingId || crypto.randomUUID();
    const nextSources = editingId
      ? sources.map(item => item.id === editingId ? {...item, title, rss_url, update_day} : item)
      : [...sources, {id: selectedId, title, rss_url, update_day, completed: false}];
    if (!persist(nextSources)) return;
    if (loadedSourceId === selectedId || loadingSourceId === selectedId) clearReader();
    const position = filteredSources().findIndex(item => item.id === selectedId);
    if (position >= 0) sourcePage = Math.floor(position / Number(pageSize.value)) + 1;
    resetForm(); renderSources();
    toast(`${wasEditing ? "RSS 地址已更新" : "RSS 地址已添加"}${position < 0 ? "，当前筛选下不可见" : ""}`);
  };
  $("[data-source-cancel]", root).onclick = resetForm;
  addButton.onclick = () => {
    const opening = sourceForm.classList.contains("is-hidden") || editingId !== null;
    resetForm();
    if (opening) { sourceForm.classList.remove("is-hidden"); addButton.setAttribute("aria-expanded", "true"); titleInput.focus(); }
  };
  const resetPage = () => { sourcePage = 1; renderSources(); };
  updateDayFilter.onchange = resetPage;
  statusFilter.onchange = resetPage;
  sourceSearch.oninput = resetPage;
  pageSize.onchange = resetPage;
  $("[data-page-prev]", root).onclick = () => { sourcePage -= 1; renderSources(); };
  $("[data-page-next]", root).onclick = () => { sourcePage += 1; renderSources(); };
  const loadSource = async id => {
    const selected = sources.find(item => item.id === id); if (!selected) return;
    clearReader();
    const version = requestVersion;
    loadingSourceId = id; readerStatus.textContent = `正在读取：${selected.title}…`; renderSources();
    try {
      const response = await fetch(`/api/rss?url=${encodeURIComponent(selected.rss_url)}`);
      const payload = await response.json().catch(() => ({}));
      if (version !== requestVersion) return;
      if (!response.ok) throw new Error(payload.error || "RSS 读取失败");
      const data = parseFeed(payload.xml || ""); loadedSourceId = selected.id; items = data.items; feedFormat = data.format;
      $("[data-feed-title]", root).textContent = `${selected.title} · ${data.title || "RSS 内容"}`;
      readerStatus.textContent = `正在查看：${selected.title}`;
      results.classList.remove("is-hidden"); renderItems($("[data-search]", root).value);
    } catch (error) {
      if (version === requestVersion) { readerStatus.textContent = `${selected.title} 读取失败，请重试。`; toast(error.message || "RSS 读取失败", true); }
    } finally { if (version === requestVersion) { loadingSourceId = null; renderSources(); } }
  };
  $("[data-search]", root).oninput = event => renderItems(event.target.value);
  const copySelected = async magnetsOnly => {
    const { urls, magnets } = selectedLinks();
    const links = magnetsOnly ? magnets : urls;
    if (!links.length) return toast(magnetsOnly ? "所选资源没有磁力链接" : "请先选择需要下载的资源", true);
    await copyText(links.join("\n"));
    const skipped = urls.length - links.length;
    toast(`已复制 ${links.length} 个${magnetsOnly ? "磁力" : "下载"}链接${skipped ? `，已跳过 ${skipped} 项` : ""}`);
  };
  $("[data-copy-selected]", root).onclick = () => copySelected(false);
  $("[data-copy-selected-magnets]", root).onclick = () => copySelected(true);
  $("[data-clear-selected]", root).onclick = () => { $$("[data-select]:checked", list).forEach(node => { node.checked = false; }); updateSelection(); };
  renderSources();
})();
