const path = require("path");
const fs = require("fs");
const dataApi = require("./forums-data");

const ROOT = path.join(__dirname, "..");
const SHELL_PATH = path.join(ROOT, "forums", "index.html");

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtDate(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", { month: "long", day: "numeric" });
}

function loadShell() {
  return fs.readFileSync(SHELL_PATH, "utf8");
}

function injectMain(shell, mainHtml, opts) {
  opts = opts || {};
  let html = shell;
  const title = opts.title || "Forums - Zombie";
  html = html.replace(/<title>[^<]*<\/title>/i, "<title>" + esc(title) + "</title>");
  if (opts.description) {
    html = html.replace(
      /(<meta name="description" content=")[^"]*(")/i,
      "$1" + esc(opts.description) + "$2"
    );
  }
  const crumbs =
    opts.crumbsHtml ||
    '<li><a title="Home" href="/"><span>Home</span></a></li><li><a href="/forums/"><span>Forums</span></a></li>';
  html = html.replace(
    /(<ul data-role="breadcrumbList">)([\s\S]*?)(<\/ul>\s*<\/nav>)/,
    "$1\n\t\t" + crumbs + "\n\t$3"
  );
  if (!/<!--kf:main-->/.test(html)) {
    throw new Error("Forum shell missing <!--kf:main--> marker");
  }
  html = html.replace(
    /<!--kf:main-->[\s\S]*?<!--\/kf:main-->/,
    "<!--kf:main-->" + mainHtml + "<!--/kf:main-->"
  );
  return html;
}

function topicUrl(topic) {
  return dataApi.topicPath(topic);
}

function renderIndex(data) {
  const groups = (data.categories || [])
    .filter((c) => c.isGroup)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const cards = groups
    .map((group) => {
      const childIds = group.children || [];
      const childCats = childIds
        .map((id) => dataApi.findCategory(data, id))
        .filter(Boolean)
        .sort((a, b) => (a.order || 0) - (b.order || 0));

      const last = dataApi.latestTopic(data, [
        group.id,
        ...childIds
      ]);

      const subs = childCats
        .map((c) => {
          let href = dataApi.forumPath(c);
          if (c.linkOnly) {
            const pinned = dataApi.topicsForForum(data, c.id)[0];
            if (pinned) href = topicUrl(pinned);
          }
          return (
            '<li><a href="' +
            esc(href) +
            '"><i class="fa-solid ' +
            esc(c.icon || "fa-folder") +
            '" aria-hidden="true"></i>' +
            esc(c.title) +
            "</a></li>"
          );
        })
        .join("\n            ");

      // Extra community shortcuts matching the old index
      let extraSubs = "";
      if (group.id === "community") {
        const discord = dataApi.findTopic(data, "107");
        if (discord) {
          extraSubs =
            '<li><a href="' +
            esc(topicUrl(discord)) +
            '"><i class="fa-brands fa-discord" aria-hidden="true"></i>Discord Community</a></li>\n            ';
        }
      }
      if (group.id === "news-support") {
        const review = dataApi.findTopic(data, "105");
        if (review) {
          extraSubs =
            '<li><a href="' +
            esc(topicUrl(review)) +
            '"><i class="fa-solid fa-star" aria-hidden="true"></i>Reviews</a></li>\n            ';
        }
      }

      return (
        '      <section class="kf-card kf-card--cols1">\n' +
        '        <span class="kf-card__img kf-card__img--' +
        esc(group.cardImg || "chat") +
        '" aria-hidden="true"></span>\n' +
        '        <div class="kf-forum kf-forum--subs">\n' +
        '          <div class="kf-forum__main">\n' +
        '            <a class="kf-forum__title" href="' +
        esc(dataApi.forumPath(group)) +
        '"><i class="fa-solid ' +
        esc(group.icon || "fa-comments") +
        '"></i>' +
        esc(group.title) +
        "</a>\n" +
        (last
          ? '            <div class="kf-forum__last"><a href="' +
            esc(topicUrl(last)) +
            '">' +
            esc(last.title) +
            '</a><i class="fa-solid fa-clock" aria-hidden="true"></i><time datetime="' +
            esc(last.updatedAt || last.createdAt) +
            '" data-kf-ago>' +
            esc(fmtDate(last.updatedAt || last.createdAt)) +
            "</time></div>\n"
          : "") +
        "          </div>\n" +
        '          <ul class="kf-subs">\n            ' +
        extraSubs +
        subs +
        "\n          </ul>\n" +
        "        </div>\n" +
        "      </section>"
      );
    })
    .join("\n");

  const topicCount = (data.topics || []).length;
  const main =
    '<div class="kf" id="zombieForums" data-kf-page="index">\n' +
    '  <div class="kf-panel">\n' +
    cards +
    "\n  </div>\n" +
    '  <div class="kf-stats">\n' +
    '    <div class="kf-stat">\n' +
    '      <i class="fa-solid fa-comments kf-stat__icon"></i>\n' +
    "      <div><strong>" +
    topicCount +
    "</strong><span>Topics</span></div>\n" +
    "    </div>\n" +
    '    <div class="kf-stat">\n' +
    '      <i class="fa-solid fa-comment kf-stat__icon"></i>\n' +
    "      <div><strong>" +
    topicCount +
    "</strong><span>Posts</span></div>\n" +
    "    </div>\n" +
    "  </div>\n" +
    '</div>\n<script src="/js/forums.js?v=local-1" defer></script>';

  return injectMain(loadShell(), main, {
    title: "Forums - Zombie",
    description: "Zombie forums: announcements, product updates, configs, showcases, and partner programs.",
    crumbsHtml:
      '<li><a title="Home" href="/"><span>Home</span></a></li><li><span>Forums</span></li>'
  });
}

function topicYoutubeId(topic) {
  return (
    topic.youtubeId ||
    dataApi.youtubeId(topic.bodyHtml || "") ||
    dataApi.youtubeId(topic.title || "") ||
    ""
  );
}

function normalizeGame(tag) {
  const t = String(tag || "").trim().toLowerCase();
  if (!t) return "Fortnite";
  if (t.indexOf("fortnite") !== -1 || t === "fn") return "Fortnite";
  if (t.indexOf("rust") !== -1) return "Rust";
  if (t.indexOf("arc") !== -1) return "ARC Raiders";
  if (t.indexOf("valorant") !== -1 || t === "valo") return "Valorant";
  if (t.indexOf("apex") !== -1) return "Apex Legends";
  if (t.indexOf("warzone") !== -1 || t === "cod" || t.indexOf("bo7") !== -1)
    return "Warzone";
  if (t === "r6" || t.indexOf("rainbow") !== -1 || t.indexOf("siege") !== -1)
    return "R6";
  if (t.indexOf("rob") !== -1) return "Rob Run";
  if (t.indexOf("hwid") !== -1 || t.indexOf("spoofer") !== -1) return "HWID Spoofer";
  if (t.indexOf("aimbot") !== -1 || t === "ai") return "AI Aimbot";
  if (t === "showcase") return "Fortnite";
  return String(tag).trim();
}

function topicGame(topic) {
  if (topic.game) return normalizeGame(topic.game);
  if (topic.tags && topic.tags[0]) return normalizeGame(topic.tags[0]);
  return normalizeGame(topic.title);
}

function renderShowcaseGrid(topics) {
  const counts = Object.create(null);
  topics.forEach((t) => {
    const g = topicGame(t);
    counts[g] = (counts[g] || 0) + 1;
  });
  const games = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));

  const chips =
    '  <div class="kf-chips" data-kf-chips>\n' +
    '    <button type="button" class="kf-chip is-active" data-kf-game="all">All <span class="kf-chip__n">' +
    topics.length +
    "</span></button>\n" +
    games
      .map((g) => {
        return (
          '    <button type="button" class="kf-chip" data-kf-game="' +
          esc(g) +
          '">' +
          esc(g) +
          ' <span class="kf-chip__n">' +
          counts[g] +
          "</span></button>"
        );
      })
      .join("\n") +
    "\n  </div>\n";

  const cards = topics
    .map((t) => {
      const yt = topicYoutubeId(t);
      const game = topicGame(t);
      const thumb = yt
        ? "https://i.ytimg.com/vi/" + encodeURIComponent(yt) + "/hqdefault.jpg"
        : "/images/avatars/methax.webp";
      return (
        '    <a class="kf-vcard" href="' +
        esc(topicUrl(t)) +
        '" data-kf-game="' +
        esc(game) +
        '"><span class="kf-vcard__thumb"><img src="' +
        esc(thumb) +
        '" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="kf-vcard__play"><i class="fa-solid fa-play"></i></span></span><span class="kf-vcard__body"><span class="kf-vcard__title">' +
        esc(t.title) +
        '</span><span class="kf-vcard__tags"><span class="kf-tag">' +
        esc(game) +
        '</span></span><span class="kf-vcard__meta">By <strong>' +
        esc(t.author || "Methax") +
        "</strong></span></span></a>"
      );
    })
    .join("\n");

  const script =
    '<script>(function(){var root=document.getElementById("zombieForums");if(!root)return;var chips=root.querySelector("[data-kf-chips]");var grid=root.querySelector("[data-kf-vgrid]");var pager=root.querySelector("[data-kf-pager]");var countEl=root.querySelector("[data-kf-count]");if(!chips||!grid)return;var perPage=12;var game="all";var page=1;function cards(){return Array.prototype.slice.call(grid.querySelectorAll(".kf-vcard"));}function visible(){return cards().filter(function(c){return game==="all"||c.getAttribute("data-kf-game")===game;});}function paint(){var list=visible();var pages=Math.max(1,Math.ceil(list.length/perPage));if(page>pages)page=pages;cards().forEach(function(c){c.hidden=true;});list.forEach(function(c,i){var on=i>=(page-1)*perPage&&i<page*perPage;c.hidden=!on;});if(countEl){countEl.textContent=list.length+" video"+(list.length===1?"":"s")+" · page "+page+" of "+pages;}if(!pager)return;pager.innerHTML="";function btn(label,p,disabled,active){var b=document.createElement("button");b.type="button";b.className="kf-page"+(active?" is-active":"");b.textContent=label;b.disabled=!!disabled;b.addEventListener("click",function(){page=p;paint();});pager.appendChild(b);}btn("‹ Prev",Math.max(1,page-1),page<=1,false);for(var i=1;i<=pages;i++)btn(String(i),i,false,i===page);btn("Next ›",Math.min(pages,page+1),page>=pages,false);}chips.addEventListener("click",function(e){var chip=e.target.closest("[data-kf-game]");if(!chip||!chips.contains(chip))return;game=chip.getAttribute("data-kf-game")||"all";page=1;Array.prototype.forEach.call(chips.querySelectorAll(".kf-chip"),function(c){c.classList.toggle("is-active",c===chip);});paint();});paint();})();</script>';

  return (
    chips +
    '  <div class="kf-vgrid" data-kf-vgrid>\n' +
    (cards ||
      '    <div class="kf-note"><i class="fa-solid fa-inbox" aria-hidden="true"></i>No videos yet.</div>') +
    "\n  </div>\n" +
    '  <div class="kf-pager" data-kf-pager></div>\n' +
    script
  );
}

function renderForum(data, cat) {
  const childIds = cat.isGroup ? cat.children || [] : [cat.id];
  const topics = [];
  childIds.forEach((id) => {
    dataApi.topicsForForum(data, id).forEach((t) => topics.push(t));
  });
  topics.sort((a, b) => {
    if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
    return (
      new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)
    );
  });

  const isShowcase =
    cat.id === "product-showcases" || cat.slug === "product-showcases";

  const rows = isShowcase
    ? null
    : topics
        .map((t) => {
          return (
            '    <a class="kf-row" href="' +
            esc(topicUrl(t)) +
            '"><img class="kf-row__avatar" src="' +
            esc(t.avatar || "/images/avatars/methax.webp") +
            '" alt="' +
            esc(t.author) +
            '" loading="lazy" referrerpolicy="no-referrer" data-kf-avatar><span class="kf-row__main"><span class="kf-row__title">' +
            esc(t.title) +
            '</span><span class="kf-row__meta">By <strong>' +
            esc(t.author) +
            "</strong>, <time datetime=\"" +
            esc(t.createdAt) +
            '" data-kf-date>' +
            esc(fmtDate(t.createdAt)) +
            '</time></span></span><span class="kf-row__ago"><time datetime="' +
            esc(t.updatedAt || t.createdAt) +
            '" data-kf-ago>' +
            esc(fmtDate(t.updatedAt || t.createdAt)) +
            "</time></span></a>"
          );
        })
        .join("\n");

  const main =
    '<div class="kf" id="zombieForums" data-kf-page="forum">\n' +
    '  <div class="kf-listHead ipsBox">\n' +
    '    <h1 class="kf-listTitle">' +
    esc(cat.title) +
    "</h1>\n" +
    '    <p class="kf-listCount"' +
    (isShowcase ? ' data-kf-count' : "") +
    ">" +
    topics.length +
    (isShowcase ? " video" : " topic") +
    (topics.length === 1 ? "" : "s") +
    (isShowcase ? " · page 1 of 1" : "") +
    "</p>\n" +
    "  </div>\n" +
    (isShowcase
      ? renderShowcaseGrid(topics)
      : '  <div class="kf-list ipsBox">\n' +
        (rows ||
          '    <div class="kf-note"><i class="fa-solid fa-inbox" aria-hidden="true"></i>No topics yet. Add one in the local admin.</div>') +
        "\n  </div>\n") +
    '</div>\n<script src="/js/forums.js?v=local-1" defer></script>';

  return injectMain(loadShell(), main, {
    title: cat.title + " - Forums - Zombie",
    crumbsHtml:
      '<li><a title="Home" href="/"><span>Home</span></a></li>' +
      '<li><a href="/forums/"><span>Forums</span></a></li>' +
      "<li><span>" +
      esc(cat.title) +
      "</span></li>"
  });
}

function renderTopic(data, topic) {
  const forum = dataApi.findCategory(data, topic.forumId) || {
    title: "Forums",
    slug: "community"
  };
  const avatar = esc(topic.avatar || "/images/avatars/methax.webp");
  const author = esc(topic.author || "Admin");
  const when = esc(topic.createdAt);
  const whenLabel = esc(fmtDate(topic.createdAt));

  const main =
    '<div class="kf kf--topic" id="zombieForums" data-kf-page="topic">' +
    '<div class="ipsPageHeader ipsResponsive_pull ipsBox ipsPadding sm:ipsPadding:half ipsMargin_bottom">' +
    '<div class="ipsFlex ipsFlex-ai:center ipsFlex-fw:wrap ipsGap:4"><div class="ipsFlex-flex:11">' +
    '<h1 class="ipsType_pageTitle ipsContained_container"><span class="ipsType_break ipsContained"><span>' +
    esc(topic.title) +
    "</span></span></h1></div></div><hr class=\"ipsHr\">" +
    '<div class="ipsPageHeader__meta ipsFlex ipsFlex-jc:between ipsFlex-ai:center ipsFlex-fw:wrap ipsGap:3">' +
    '<div class="ipsFlex-flex:11"><div class="ipsPhotoPanel ipsPhotoPanel_mini ipsPhotoPanel_notPhone ipsClearfix">' +
    '<span class="ipsUserPhoto ipsUserPhoto_mini"><img src="' +
    avatar +
    '" alt="' +
    author +
    '" loading="lazy" referrerpolicy="no-referrer" data-kf-avatar></span>' +
    "<div><p class=\"ipsType_reset ipsType_blendLinks\"><span class=\"ipsType_normal\"><strong>By " +
    author +
    '</strong><br><span class="ipsType_light"><time datetime="' +
    when +
    '" data-kf-date>' +
    whenLabel +
    '</time> in <a href="' +
    esc(dataApi.forumPath(forum)) +
    '">' +
    esc(forum.title) +
    "</a></span></span></p></div></div></div>" +
    '<div class="ipsFlex-flex:01"><div class="ipsShareLinks"><button type="button" class="ipsShareButton ipsButton ipsButton_verySmall ipsButton_link ipsButton_link--light kf-share" data-kf-share="' +
    esc(topicUrl(topic)) +
    '" data-kf-share-title="' +
    esc(topic.title) +
    '"><span><i class="fa-solid fa-share-nodes"></i></span>&nbsp;<span data-kf-share-text>Share</span></button></div></div></div></div>' +
    '<div class="cTopic ipsClear ipsSpacer_top"><article class="cPost ipsBox ipsResponsive_pull ipsComment ipsComment_parent ipsClearfix ipsClear ipsColumns ipsColumns_noSpacing ipsColumns_collapsePhone">' +
    '<aside class="ipsComment_author cAuthorPane ipsColumn ipsColumn_medium ipsResponsive_hidePhone">' +
    '<h3 class="ipsType_sectionHead cAuthorPane_author ipsType_blendLinks ipsType_break"><strong>' +
    author +
    "</strong></h3>" +
    '<ul class="cAuthorPane_info ipsList_reset"><li data-role="photo" class="cAuthorPane_photo"><div class="cAuthorPane_photoWrap"><span class="ipsUserPhoto ipsUserPhoto_large"><img src="' +
    avatar +
    '" alt="' +
    author +
    '" loading="lazy" referrerpolicy="no-referrer" data-kf-avatar></span></div></li>' +
    '<li data-role="group">' +
    esc(topic.authorRole || "Member") +
    "</li></ul></aside>" +
    '<div class="ipsColumn ipsColumn_fluid ipsMargin:none"><div class="ipsComment_content ipsType_medium">' +
    '<div class="ipsComment_meta ipsType_light ipsFlex ipsFlex-ai:center ipsFlex-jc:between ipsFlex-fd:row-reverse"><div></div><div class="ipsType_reset ipsResponsive_hidePhone">Posted <time datetime="' +
    when +
    '" data-kf-date>' +
    whenLabel +
    "</time></div></div>" +
    '<div class="cPost_contentWrap"><div data-role="commentContent" class="ipsType_normal ipsType_richText ipsPadding_bottom ipsContained kf-post">' +
    (topic.bodyHtml || "<p></p>") +
    "</div></div></div></div></article></div></div>" +
    '\n<script src="/js/forums.js?v=local-1" defer></script>';

  return injectMain(loadShell(), main, {
    title: topic.title + " - Forums - Zombie",
    crumbsHtml:
      '<li><a title="Home" href="/"><span>Home</span></a></li>' +
      '<li><a href="/forums/"><span>Forums</span></a></li>' +
      '<li><a href="' +
      esc(dataApi.forumPath(forum)) +
      '"><span>' +
      esc(forum.title) +
      "</span></a></li>" +
      "<li><span>" +
      esc(topic.title) +
      "</span></li>"
  });
}

module.exports = {
  renderIndex,
  renderForum,
  renderTopic,
  injectMain
};
