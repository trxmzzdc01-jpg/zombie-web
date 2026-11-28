const store = require("./forums-store");

const DATA_PATH = store.DATA_PATH;

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Sync read of bundled/local file (build scripts, fallback). */
function read() {
  return store.readLocal();
}

/** Async read — GitHub on Vercel when token set, else local file. */
async function readAsync() {
  return store.get();
}

function write(data) {
  return store.writeLocal(data);
}

async function writeAsync(data) {
  return store.set(data);
}

function categoriesById(data) {
  const map = Object.create(null);
  (data.categories || []).forEach((c) => {
    map[c.id] = c;
  });
  return map;
}

function topicsForForum(data, forumId) {
  return (data.topics || [])
    .filter((t) => t.forumId === forumId)
    .sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
    });
}

function latestTopic(data, forumIds) {
  const set = new Set(forumIds);
  let best = null;
  (data.topics || []).forEach((t) => {
    if (!set.has(t.forumId)) return;
    if (
      !best ||
      new Date(t.updatedAt || t.createdAt) >
        new Date(best.updatedAt || best.createdAt)
    ) {
      best = t;
    }
  });
  return best;
}

function findCategory(data, key) {
  const want = String(key || "");
  return (data.categories || []).find(
    (c) => c.id === want || c.slug === want || slugify(c.title) === slugify(want)
  );
}

function findTopic(data, key) {
  const want = String(key || "");
  const asNum = parseInt(want, 10);
  return (data.topics || []).find((t) => {
    if (String(t.id) === want) return true;
    if (t.slug === want) return true;
    if (Number.isFinite(asNum) && t.id === asNum) return true;
    // allow /forums/topic/320-something/ → match by leading id
    if (want.indexOf(String(t.id) + "-") === 0) return true;
    return false;
  });
}

function nextTopicId(data) {
  let max = 0;
  (data.topics || []).forEach((t) => {
    if (t.id > max) max = t.id;
  });
  return max + 1;
}

function topicPath(topic) {
  return "/forums/topic/" + encodeURIComponent(topic.slug) + "/";
}

function forumPath(cat) {
  return "/forums/forum/" + encodeURIComponent(cat.slug) + "/";
}

function buildTopic(data, input) {
  const id = nextTopicId(data);
  const title = String(input.title || "").trim();
  if (!title) throw new Error("Title is required");
  const forum = findCategory(data, input.forumId);
  if (!forum || forum.isGroup) throw new Error("Pick a real forum section (not a group)");
  const slugBase = id + "-" + slugify(title);
  const yt =
    youtubeId(input.youtubeUrl) ||
    youtubeId(input.youtubeId) ||
    youtubeId(input.bodyHtml) ||
    "";
  const tags = Array.isArray(input.tags)
    ? input.tags.map((t) => String(t).trim()).filter(Boolean)
    : String(input.tags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
  return {
    id,
    slug: slugBase.slice(0, 80),
    forumId: forum.id,
    title,
    author: String(input.author || "Methax").trim() || "Methax",
    authorRole: String(
      input.authorRole ||
        (String(input.author || "").toLowerCase() === "trx"
          ? "Zombie Administrator"
          : "Zombie Services Owner")
    ).trim(),
    avatar: String(input.avatar || "/images/avatars/methax.webp").trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    pinned: !!input.pinned,
    youtubeId: yt || undefined,
    tags: tags.length ? tags : undefined,
    game: input.game ? String(input.game).trim() : undefined,
    bodyHtml: withYoutube(input.bodyHtml || "<p></p>", input.youtubeUrl || yt)
  };
}

async function createTopic(input) {
  const data = await readAsync();
  const topic = buildTopic(data, input);
  data.topics = data.topics || [];
  data.topics.push(topic);
  await writeAsync(data);
  return topic;
}

async function updateTopic(id, input) {
  const data = await readAsync();
  const topic = findTopic(data, id);
  if (!topic) throw new Error("Topic not found");
  if (input.title != null) topic.title = String(input.title).trim();
  if (input.bodyHtml != null) {
    topic.bodyHtml = withYoutube(input.bodyHtml, input.youtubeUrl || input.youtubeId);
  } else if (input.youtubeUrl || input.youtubeId) {
    topic.bodyHtml = withYoutube(
      topic.bodyHtml,
      input.youtubeUrl || input.youtubeId
    );
  }
  if (input.youtubeUrl != null || input.youtubeId != null) {
    topic.youtubeId =
      youtubeId(input.youtubeUrl) ||
      youtubeId(input.youtubeId) ||
      youtubeId(topic.bodyHtml) ||
      topic.youtubeId;
  }
  if (input.tags != null) {
    topic.tags = Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim()).filter(Boolean)
      : String(input.tags || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
  }
  if (input.game != null) topic.game = String(input.game).trim();
  if (input.author != null) topic.author = String(input.author).trim();
  if (input.authorRole != null) topic.authorRole = String(input.authorRole).trim();
  if (input.avatar != null) topic.avatar = String(input.avatar).trim();
  if (input.pinned != null) topic.pinned = !!input.pinned;
  if (input.forumId != null) {
    const forum = findCategory(data, input.forumId);
    if (!forum || forum.isGroup) throw new Error("Invalid forum");
    topic.forumId = forum.id;
  }
  topic.updatedAt = new Date().toISOString();
  await writeAsync(data);
  return topic;
}

async function deleteTopic(id) {
  const data = await readAsync();
  const before = data.topics.length;
  data.topics = (data.topics || []).filter(
    (t) => String(t.id) !== String(id) && t.slug !== String(id)
  );
  if (data.topics.length === before) throw new Error("Topic not found");
  await writeAsync(data);
  return true;
}

function youtubeId(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  const m = raw.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/)|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{6,})/
  );
  return m ? m[1] : "";
}

function youtubeEmbedHtml(id) {
  return (
    '<div class="kf-player"><iframe src="https://www.youtube.com/embed/' +
    id +
    '" title="YouTube video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>'
  );
}

function withYoutube(bodyHtml, youtubeUrl) {
  let html = String(bodyHtml || "");
  const id = youtubeId(youtubeUrl);
  if (!id) return html;
  if (html.indexOf("youtube.com/embed/" + id) !== -1) return html;
  const block = youtubeEmbedHtml(id);
  if (!html.trim()) return block;
  return html.replace(/\s*$/, "") + "\n" + block;
}

async function createCategory(input) {
  const data = await readAsync();
  const title = String(input.title || "").trim();
  if (!title) throw new Error("Category title is required");
  const isGroup = !!input.isGroup;
  let id = slugify(input.id || title);
  if (!id) throw new Error("Invalid category id");
  if (findCategory(data, id)) {
    id = id + "-" + Date.now().toString(36);
  }
  const cat = {
    id,
    slug: id,
    title,
    icon: String(input.icon || (isGroup ? "fa-comments" : "fa-folder")).trim(),
    order:
      input.order != null
        ? Number(input.order) || 0
        : (data.categories || []).length + 1
  };
  if (isGroup) {
    cat.isGroup = true;
    cat.cardImg = String(input.cardImg || "chat").trim() || "chat";
    cat.children = [];
  } else {
    const parent = findCategory(data, input.parentId);
    if (!parent || !parent.isGroup) {
      throw new Error("Pick which group this section belongs in");
    }
    cat.parentId = parent.id;
    parent.children = parent.children || [];
    if (parent.children.indexOf(cat.id) === -1) parent.children.push(cat.id);
  }
  data.categories = data.categories || [];
  data.categories.push(cat);
  await writeAsync(data);
  return cat;
}

async function updateCategory(id, input) {
  const data = await readAsync();
  const cat = findCategory(data, id);
  if (!cat) throw new Error("Category not found");
  if (input.title != null) cat.title = String(input.title).trim();
  if (input.icon != null) cat.icon = String(input.icon).trim();
  if (input.order != null) cat.order = Number(input.order) || cat.order;
  if (input.cardImg != null && cat.isGroup) {
    cat.cardImg = String(input.cardImg).trim() || cat.cardImg;
  }
  if (!cat.isGroup && input.parentId != null) {
    const nextParent = findCategory(data, input.parentId);
    if (!nextParent || !nextParent.isGroup) {
      throw new Error("Invalid parent group");
    }
    const oldParent = cat.parentId && findCategory(data, cat.parentId);
    if (oldParent && Array.isArray(oldParent.children)) {
      oldParent.children = oldParent.children.filter((x) => x !== cat.id);
    }
    cat.parentId = nextParent.id;
    nextParent.children = nextParent.children || [];
    if (nextParent.children.indexOf(cat.id) === -1) {
      nextParent.children.push(cat.id);
    }
  }
  await writeAsync(data);
  return cat;
}

async function deleteCategory(id) {
  const data = await readAsync();
  const cat = findCategory(data, id);
  if (!cat) throw new Error("Category not found");
  if (cat.isGroup && (cat.children || []).length) {
    throw new Error("Remove or move child sections first");
  }
  const used = (data.topics || []).some((t) => t.forumId === cat.id);
  if (used) throw new Error("Move or delete topics in this section first");
  if (cat.parentId) {
    const parent = findCategory(data, cat.parentId);
    if (parent && Array.isArray(parent.children)) {
      parent.children = parent.children.filter((x) => x !== cat.id);
    }
  }
  data.categories = (data.categories || []).filter((c) => c.id !== cat.id);
  await writeAsync(data);
  return true;
}

module.exports = {
  DATA_PATH,
  read,
  readAsync,
  write,
  writeAsync,
  slugify,
  youtubeId,
  youtubeEmbedHtml,
  withYoutube,
  categoriesById,
  topicsForForum,
  latestTopic,
  findCategory,
  findTopic,
  topicPath,
  forumPath,
  createTopic,
  updateTopic,
  deleteTopic,
  createCategory,
  updateCategory,
  deleteCategory
};
