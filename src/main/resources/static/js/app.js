// ==================== 全局配置 ====================
const USE_MOCK_DATA = false; // 设置为true使用模拟数据，false调用后端API
const API_BASE_URL = "http://localhost:8080/api";

// localStorage空间管理
function checkStorageQuota() {
  try {
    const testKey = "__storage_test__";
    const testData = "x".repeat(1024); // 1KB
    let totalSize = 0;

    // 测试可存储大小
    while (totalSize < 5 * 1024 * 1024) {
      // 最多测5MB
      localStorage.setItem(testKey + totalSize, testData);
      totalSize += testData.length;
    }
  } catch (e) {
    // 清除测试数据
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("__storage_test__")) {
        localStorage.removeItem(key);
      }
    });
    return false;
  }
  return true;
}

// 清理旧用户数据（保留最近5个用户）
function cleanupOldUsers() {
  const users = JSON.parse(localStorage.getItem("users") || "[]");
  if (users.length > 5) {
    const recentUsers = users.slice(-5);
    localStorage.setItem("users", JSON.stringify(recentUsers));
    console.log("已清理旧用户数据，保留最近5个用户");
  }
}

// ==================== 全局状态 ====================
let currentUser = null;
let currentRole = null;
let roles = [];
let chatMessages = [];
let memories = [];
let myRoles = []; // 用户创建的角色
let users = []; // 所有用户列表（仅管理员可见）

// ==================== 页面初始化 ====================
document.addEventListener("DOMContentLoaded", function () {
  const currentPage = window.location.pathname;

  if (currentPage.includes("chat.html")) {
    initChatPage();
  } else {
    initAuthPage();
  }
});

// ==================== 认证页面功能 ====================
function initAuthPage() {
  const savedUser = localStorage.getItem("currentUser");
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
    window.location.href = "chat.html";
  }
}

function showRegister() {
  document.getElementById("loginForm").style.display = "none";
  document.getElementById("registerForm").style.display = "block";
  hideMessage();
}

function showLogin() {
  document.getElementById("registerForm").style.display = "none";
  document.getElementById("loginForm").style.display = "block";
  hideMessage();
}

async function handleLogin() {
  const userId = document.getElementById("loginUserId").value.trim();
  const password = document.getElementById("loginPassword").value.trim();

  if (!userId) {
    showMessage("请输入用户ID", "error");
    return;
  }

  if (!password) {
    showMessage("请输入密码", "error");
    return;
  }

  try {
    if (USE_MOCK_DATA) {
      // 模拟登录，检查本地存储的用户
      const users = JSON.parse(localStorage.getItem("users") || "[]");
      const user = users.find(
        (u) => u.userId === userId && u.password === password,
      );

      if (user) {
        currentUser = user;
        localStorage.setItem("currentUser", JSON.stringify(currentUser));
        showMessage("登录成功！", "success");
        setTimeout(() => (window.location.href = "chat.html"), 800);
      } else {
        showMessage("用户ID或密码错误", "error");
      }
    } else {
      const response = await fetch(`${API_BASE_URL}/user/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: userId, password: password }),
      });
      const result = await response.json();
      if (result.code === 200) {
        currentUser = result.data;
        localStorage.setItem("currentUser", JSON.stringify(currentUser));
        showMessage("登录成功！", "success");
        setTimeout(() => (window.location.href = "chat.html"), 800);
      } else {
        showMessage(result.message || "登录失败", "error");
      }
    }
  } catch (error) {
    console.error("登录错误:", error);
    showMessage("登录失败，请检查后端服务是否启动", "error");
  }
}

async function handleRegister() {
  const userId = document.getElementById("regUserId").value.trim();
  const password = document.getElementById("regPassword").value.trim();
  const nickname = document.getElementById("regNickname").value.trim();
  const bio = document.getElementById("regBio").value.trim();
  const avatarInput = document.getElementById("regAvatar");

  if (!userId || !password || !nickname) {
    showMessage("用户ID、密码和昵称为必填项", "error");
    return;
  }

  if (password.length < 6) {
    showMessage("密码长度至少为6位", "error");
    return;
  }

  try {
    let avatarData = null;

    // 处理头像上传（自动压缩）
    if (avatarInput.files && avatarInput.files[0]) {
      try {
        // 先检查文件大小
        const file = avatarInput.files[0];
        const maxSize = 2 * 1024 * 1024; // 允许最大2MB的原图

        if (file.size > maxSize) {
          showMessage(
            `图片过大（${(file.size / 1024 / 1024).toFixed(1)}MB），请选择小于2MB的图片`,
            "error",
          );
          return;
        }

        // 压缩图片：最大150px，质量60%（更小以适应数据库）
        avatarData = await compressImage(file, 150, 0.6);
        const sizeKB = (avatarData.length / 1024).toFixed(1);
        console.log("头像压缩后大小:", sizeKB, "KB");

        // 如果压缩后仍然太大，再次压缩
        if (avatarData.length > 50 * 1024) {
          // 超过50KB
          console.warn("头像仍然较大，进行二次压缩");
          avatarData = await compressImage(file, 100, 0.5);
          console.log(
            "二次压缩后大小:",
            (avatarData.length / 1024).toFixed(1),
            "KB",
          );
        }
      } catch (fileError) {
        console.error("头像处理失败:", fileError);
        showMessage("头像处理失败：" + fileError.message, "error");
        return;
      }
    }

    if (USE_MOCK_DATA) {
      // 检查用户是否已存在
      const users = JSON.parse(localStorage.getItem("users") || "[]");
      if (users.find((u) => u.userId === userId)) {
        showMessage("用户ID已存在", "error");
        return;
      }

      currentUser = {
        userId: userId,
        nickname: nickname,
        password: password,
        bio: bio || "暂无简介",
        avatar: avatarData,
        relationStage: "initial",
      };

      // 保存用户到本地存储
      users.push(currentUser);

      try {
        localStorage.setItem("users", JSON.stringify(users));
        localStorage.setItem("currentUser", JSON.stringify(currentUser));
      } catch (storageError) {
        console.error("存储空间不足:", storageError);

        // 尝试清理旧数据
        cleanupOldUsers();

        // 重新尝试保存
        try {
          const updatedUsers = JSON.parse(
            localStorage.getItem("users") || "[]",
          );
          updatedUsers.push(currentUser);
          localStorage.setItem("users", JSON.stringify(updatedUsers));
          localStorage.setItem("currentUser", JSON.stringify(currentUser));
          showMessage("注册成功！（已清理旧数据）", "success");
        } catch (e) {
          showMessage("存储空间不足，请清除浏览器缓存后重试", "error");
          return;
        }
      }

      showMessage("注册成功！", "success");
      setTimeout(() => (window.location.href = "chat.html"), 800);
    } else {
      // 调试：打印要发送的数据
      console.log("注册数据:", {
        userId,
        nickname,
        hasAvatar: !!avatarData,
        avatarLength: avatarData ? avatarData.length : 0,
      });

      const response = await fetch(`${API_BASE_URL}/user/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          password,
          nickname,
          bio,
          avatar: avatarData,
          relationStage: "initial",
        }),
      });
      const result = await response.json();
      console.log("注册响应:", result);
      if (result.code === 200) {
        currentUser = result.data;
        console.log("返回的用户数据:", currentUser);
        // 确保头像数据不丢失
        if (avatarData && !currentUser.avatar) {
          console.log("后端未返回头像，使用前端数据");
          currentUser.avatar = avatarData;
        }
        localStorage.setItem("currentUser", JSON.stringify(currentUser));
        showMessage("注册成功！", "success");
        setTimeout(() => (window.location.href = "chat.html"), 800);
      } else {
        showMessage(result.message || "注册失败", "error");
      }
    }
  } catch (error) {
    console.error("注册错误:", error);
    showMessage("注册失败，请检查后端服务是否启动", "error");
  }
}

// 读取文件为Base64（带大小限制）
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    // 检查文件大小（限制为500KB）
    const maxSize = 500 * 1024; // 500KB
    if (file.size > maxSize) {
      reject(
        new Error(
          `图片过大（${(file.size / 1024).toFixed(1)}KB），请选择小于500KB的图片`,
        ),
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("文件读取失败"));
    reader.readAsDataURL(file);
  });
}

// 压缩图片（使用Canvas）- 优化版
function compressImage(file, maxWidth = 300, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        // 计算缩放比例（保持宽高比）
        if (width > maxWidth || height > maxWidth) {
          const ratio = Math.min(maxWidth / width, maxWidth / height);
          width = Math.floor(width * ratio);
          height = Math.floor(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        // 启用图像平滑，提高质量
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);

        // 转换为JPEG并压缩
        const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(compressedDataUrl);
      };
      img.onerror = () => reject(new Error("图片加载失败"));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error("文件读取失败"));
    reader.readAsDataURL(file);
  });
}

// 预览头像
function previewAvatar(event) {
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      const preview = document.getElementById("avatarPreview");
      preview.style.backgroundImage = `url(${e.target.result})`;
      preview.style.display = "block";
    };
    reader.readAsDataURL(file);
  }
}

function showMessage(text, type) {
  const messageEl = document.getElementById("message");
  if (messageEl) {
    messageEl.textContent = text;
    messageEl.className = `message ${type}`;
    messageEl.style.display = "block";
  }
}

function hideMessage() {
  const messageEl = document.getElementById("message");
  if (messageEl) {
    messageEl.style.display = "none";
  }
}

// ==================== 聊天页面功能 ====================
async function initChatPage() {
  const savedUser = localStorage.getItem("currentUser");
  if (!savedUser) {
    window.location.href = "index.html";
    return;
  }

  currentUser = JSON.parse(savedUser);

  // 检查是否为管理员（假设admin用户为管理员）
  if (currentUser.userId === "admin" || currentUser.isAdmin) {
    document.getElementById("userManagementNav").style.display = "flex";
  }

  // 清除旧的缓存数据
  checkFirstLogin();

  await loadRoles();
  await loadMyRoles();
  loadProfile();
  
  // 初始化可拖动布局
  setTimeout(() => {
    initResizableLayout();
  }, 100);
}

// 切换标签页
function switchTab(tabName) {
  // 更新导航菜单激活状态
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.remove("active");
  });
  document.querySelector(`[data-tab="${tabName}"]`).classList.add("active");

  // 显示对应的内容区域
  document.querySelectorAll(".tab-content").forEach((content) => {
    content.classList.remove("active");
  });
  document.getElementById(`${tabName}Tab`).classList.add("active");

  // 根据标签页加载数据
  if (tabName === "chat") {
    renderChatRoleList();
  } else if (tabName === "roles") {
    renderMyRoles();
  } else if (tabName === "profile") {
    loadProfile();
  } else if (tabName === "users") {
    loadUsers();
  }
}

async function loadRoles() {
  // 直接使用模拟数据 - 默认角色（已删除示例角色）
  roles = [];
}

// 加载用户创建的角色
async function loadMyRoles() {
  // 从localStorage加载用户创建的角色
  const savedRoles = localStorage.getItem(`myRoles_${currentUser.userId}`);
  if (savedRoles) {
    myRoles = JSON.parse(savedRoles);
  } else {
    myRoles = [];
  }
  
  // 更新角色数量显示
  updateRolesCount();
}

// 更新角色数量显示
function updateRolesCount() {
  const countEl = document.getElementById('myRolesCount');
  if (countEl) {
    // 隐藏角色数量标签，保持页面清爽
    countEl.style.display = 'none';
  }
}

// 保存用户创建的角色
function saveMyRoles() {
  localStorage.setItem(
    `myRoles_${currentUser.userId}`,
    JSON.stringify(myRoles),
  );
}

// 渲染聊天侧边栏的角色列表
function renderChatRoleList() {
  const chatRoleListEl = document.getElementById("chatRoleList");
  if (!chatRoleListEl) return;

  // 合并默认角色和自定义角色
  const allRoles = [...roles, ...myRoles];
  
  // 获取搜索关键词
  const searchTerm = document.getElementById('roleSearchInput')?.value.toLowerCase() || '';
  
  // 过滤角色
  const filteredRoles = searchTerm 
    ? allRoles.filter(role => role.roleName.toLowerCase().includes(searchTerm))
    : allRoles;

  if (filteredRoles.length === 0) {
    chatRoleListEl.innerHTML = `
      <div style="text-align: center; padding: 30px; color: #999;">
        <p>未找到匹配的角色</p>
      </div>
    `;
    return;
  }

  chatRoleListEl.innerHTML = filteredRoles
    .map((role) => {
      // 判断是否为图片头像
      const isImage =
        role.avatarType === "image" ||
        (role.avatarUrl && role.avatarUrl.startsWith("data:image"));

      // 精简描述：只显示第一行或前30个字符
      let descText = role.personaPrompt || "AI陪伴角色";
      const firstLine = descText.split("\n")[0];
      if (firstLine.length > 30) {
        descText = firstLine.substring(0, 30) + "...";
      } else if (descText.length > 30) {
        descText = descText.substring(0, 30) + "...";
      }

      return `
            <div class="chat-role-item" onclick="selectRole('${role.roleId}')">
                <div class="chat-role-item-header">
                    ${
                      isImage
                        ? `<img src="${role.avatarUrl}" class="chat-role-item-avatar-img" alt="${role.roleName}">`
                        : `<span class="chat-role-item-avatar">${role.avatarUrl || "🤖"}</span>`
                    }
                    <span class="chat-role-item-name">${role.roleName}</span>
                </div>
                <div class="chat-role-item-desc" title="${role.personaPrompt || ""}">${descText}</div>
            </div>
        `;
    })
    .join("");
}

// 过滤角色（搜索功能）
function filterRoles() {
  renderChatRoleList();
}

// 设置聊天背景图
function setupChatBackground() {
  const chatAreaEl = document.querySelector(".chat-area");
  if (!chatAreaEl) return;

  // 移除旧背景
  const oldBg = chatAreaEl.querySelector(".chat-background");
  if (oldBg) {
    oldBg.remove();
  }

  // 如果当前角色有图片头像，设置为背景
  if (currentRole && currentRole.avatarType === "image") {
    const bgDiv = document.createElement("div");
    bgDiv.className = "chat-background";
    bgDiv.style.backgroundImage = `url(${currentRole.avatarUrl})`;
    chatAreaEl.insertBefore(bgDiv, chatAreaEl.firstChild);
  }
}

function renderRoleList() {
  // 此函数已废弃，使用renderChatRoleList替代
}

function selectRole(roleId) {
  // 在所有角色中查找（包括默认角色和自定义角色）
  const allRoles = [...roles, ...myRoles];
  currentRole = allRoles.find((r) => r.roleId === roleId);
  if (!currentRole) return;

  // 更新UI
  document
    .querySelectorAll(".chat-role-item")
    .forEach((el) => el.classList.remove("active"));
  event.currentTarget.classList.add("active");

  // 判断是否为图片头像
  const isImage =
    currentRole.avatarType === "image" ||
    (currentRole.avatarUrl && currentRole.avatarUrl.startsWith("data:image"));

  // 更新聊天头部
  const chatRoleAvatarEl = document.getElementById("chatRoleAvatar");
  if (isImage) {
    chatRoleAvatarEl.innerHTML = `<img src="${currentRole.avatarUrl}" class="role-avatar-img" alt="${currentRole.roleName}">`;
  } else {
    chatRoleAvatarEl.textContent = currentRole.avatarUrl || "🤖";
    chatRoleAvatarEl.className = "role-avatar"; // 恢复原有样式
  }

  document.getElementById("chatRoleName").textContent = currentRole.roleName;
  // 初始化时先显示默认值，然后异步获取真实好感度
  document.getElementById("favorabilityDisplay").textContent = "好感度: --";
  document.getElementById("emotionDisplay").textContent = "情绪: --";
  
  // 异步获取真实好感度
  loadFavorability(currentRole.roleName);

  // 设置聊天背景图（如果是图片头像的角色）
  setupChatBackground();

  // 显示聊天界面
  showChatInterface();
  
  // 显示角色详情按钮
  const roleDetailsBtn = document.getElementById('roleDetailsBtn');
  if (roleDetailsBtn) roleDetailsBtn.style.display = 'block';

  // 加载对应角色的记忆
  loadMemories();
  
  loadChatMessages();
}

// 切换角色信息面板
function toggleRoleInfoPanel() {
  const panel = document.getElementById("roleInfoPanel");
  const isVisible = panel.style.display !== "none";
  
  if (isVisible) {
    panel.style.display = "none";
  } else {
    // 更新面板内容
    updateRoleInfoPanel();
    panel.style.display = "block";
  }
}

// 更新角色信息面板内容
function updateRoleInfoPanel() {
  if (!currentRole) {
    return;
  }

  // 更新好感度和情绪显示
  const favorabilityText = document.getElementById("favorabilityDisplay").textContent;
  const emotionText = document.getElementById("emotionDisplay").textContent;
  
  // 提取数值
  const favorability = favorabilityText.replace("好感度: ", "");
  const emotion = emotionText.replace("情绪: ", "");
  
  document.getElementById("currentFavorability").textContent = favorability;
  document.getElementById("currentEmotion").textContent = emotion;
  
  // 计算对话轮数
  const conversationCount = chatMessages ? chatMessages.length : 0;
  document.getElementById("conversationCount").textContent = conversationCount;

  // 加载并显示长期记忆
  loadAndRenderMemories();
}

// 加载并渲染长期记忆
function loadAndRenderMemories() {
  // 初始化记忆数组（如果不存在）
  if (!memories) {
    memories = [];
  }

  const memoryListEl = document.getElementById("memoryList");
  
  if (!memories || memories.length === 0) {
    memoryListEl.innerHTML = '<div class="empty-memory">暂无长期记忆</div>';
    return;
  }

  memoryListEl.innerHTML = memories.map((memory, index) => `
    <div class="memory-item">
      <div class="memory-actions">
        <button class="memory-action-btn" onclick="editMemory(${index})">编辑</button>
        <button class="memory-action-btn" onclick="deleteMemory(${index})">删除</button>
      </div>
      <div class="memory-content">${memory.content}</div>
    </div>
  `).join("");
}

// 添加新记忆
function addNewMemory() {
  const memoryContent = prompt("请输入要添加的记忆内容:");
  
  if (memoryContent && memoryContent.trim() !== "") {
    // 初始化记忆数组（如果不存在）
    if (!memories) {
      memories = [];
    }
    
    const newMemory = {
      id: Date.now(), // 使用时间戳作为唯一ID
      content: memoryContent.trim(),
      createdAt: new Date().toISOString()
    };
    
    memories.push(newMemory);
    saveMemories(); // 保存到本地存储
    loadAndRenderMemories(); // 重新渲染记忆列表
  }
}

// 编辑记忆
function editMemory(index) {
  if (index >= 0 && index < memories.length) {
    const updatedContent = prompt("编辑记忆内容:", memories[index].content);
    
    if (updatedContent !== null && updatedContent.trim() !== "") {
      memories[index].content = updatedContent.trim();
      saveMemories(); // 保存到本地存储
      loadAndRenderMemories(); // 重新渲染记忆列表
    }
  }
}

// 删除记忆
function deleteMemory(index) {
  if (index >= 0 && index < memories.length) {
    if (confirm("确定要删除这条记忆吗？")) {
      memories.splice(index, 1);
      saveMemories(); // 保存到本地存储
      loadAndRenderMemories(); // 重新渲染记忆列表
    }
  }
}

// 保存记忆到本地存储
function saveMemories() {
  if (currentRole) {
    const key = `memories_${currentRole.roleId}_${currentUser.userId}`;
    localStorage.setItem(key, JSON.stringify(memories));
  }
}

// 加载记忆从本地存储
function loadMemories() {
  if (currentRole) {
    const key = `memories_${currentRole.roleId}_${currentUser.userId}`;
    const savedMemories = localStorage.getItem(key);
    
    if (savedMemories) {
      memories = JSON.parse(savedMemories);
    } else {
      memories = []; // 初始化为空数组
    }
  } else {
    memories = []; // 如果没有当前角色，则初始化为空数组
  }
}

// 提示用户清除缓存（仅在首次登录时显示）
function checkFirstLogin() {
  const hasClearedCache = localStorage.getItem('hasClearedCache');
  if (!hasClearedCache) {
    // 清除旧的示例角色数据
    localStorage.removeItem('myRoles_' + (currentUser?.userId || ''));
    localStorage.setItem('hasClearedCache', 'true');
    console.log('已清除缓存数据，如果仍看到旧角色，请强制刷新页面（Ctrl+F5）');
  }
}

function getChatHistoryKey() {
  if (!currentUser || !currentRole) return null;
  return `chatHistory_${currentUser.userId}_${currentRole.roleId}`;
}

function saveChatMessages() {
  const key = getChatHistoryKey();
  if (!key) return;
  localStorage.setItem(key, JSON.stringify(chatMessages));
}

function loadChatMessages() {
  const key = getChatHistoryKey();
  if (!key) return;

  const saved = localStorage.getItem(key);
  if (saved) {
    try {
      chatMessages = JSON.parse(saved) || [];
    } catch (e) {
      chatMessages = [];
    }
  } else {
    chatMessages = [];
  }

  renderMessages();

  if (chatMessages.length === 0) {
    addSystemMessage(currentRole.greeting || "你好！很高兴和你聊天~");
  }
}

function renderMessages() {
  const messagesEl = document.getElementById("chatMessages");
  if (!messagesEl) return;

  if (chatMessages.length === 0) {
    messagesEl.innerHTML = `
            <div class="welcome-message">
                <p>👋 欢迎使用情感陪伴聊天系统</p>
                <p>请从左侧选择一个角色开始对话吧~</p>
            </div>
        `;
    return;
  }

  messagesEl.innerHTML = chatMessages
    .map(
      (msg) => `
        <div class="message-bubble ${msg.sender === "user" ? "message-user" : "message-role"}">
            <div>${msg.content}</div>
            <div class="message-time">${formatTime(msg.timestamp)}</div>
        </div>
    `,
    )
    .join("");

  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addSystemMessage(content) {
  chatMessages.push({
    messageId: "sys_" + Date.now(),
    sender: "role",
    content: content,
    timestamp: new Date(),
  });
  renderMessages();
  saveChatMessages();
}

async function sendMessage() {
  const inputEl = document.getElementById("messageInput");
  const content = inputEl.value.trim();

  if (!content) {
    alert("请输入消息内容");
    return;
  }

  if (!currentRole) {
    alert("请先选择一个角色");
    return;
  }

  // 添加用户消息
  chatMessages.push({
    messageId: "user_" + Date.now(),
    sender: "user",
    content: content,
    timestamp: new Date(),
  });
  renderMessages();
  saveChatMessages();
  inputEl.value = "";

  if (USE_MOCK_DATA) {
    // 模拟AI回复
    setTimeout(() => {
      const replies = [
        "我理解你的感受，能详细说说吗？",
        "这听起来很有趣！继续告诉我~",
        "我明白你的意思，你觉得这样怎么样？",
        "谢谢你分享这些，我很高兴能听你说",
        "嗯嗯，我在认真听呢，请继续",
        "这确实是个值得思考的问题",
      ];
      const randomReply = replies[Math.floor(Math.random() * replies.length)];

      chatMessages.push({
        messageId: "ai_" + Date.now(),
        sender: "role",
        content: `【${currentRole.roleName}】${randomReply}`,
        timestamp: new Date(),
      });
      renderMessages();
      saveChatMessages();
      
      // 更新好感度显示
      setTimeout(() => {
        loadFavorability(currentRole.roleName);
      }, 500); // 短暂延迟以确保后端处理完成
    }, 1000);
    return;
  }

  try {
    const memoriesText = memories.length > 0 
      ? "\n\n【用户偏好和习惯】\n" + memories.map(m => "- " + m.content).join("\n")
      : "";
    
    const response = await fetch(`${API_BASE_URL}/chat/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: currentUser.userId,
        roleName: currentRole.roleName,
        rolePrompt: currentRole.personaPrompt || "",
        content: content,
        memories: memoriesText,
      }),
    });
    const result = await response.json();
    if (result.code === 200 && result.data) {
      chatMessages.push({
        messageId: "ai_" + Date.now(),
        sender: "role",
        content: `【${currentRole.roleName}】${result.data.reply}`,
        timestamp: new Date(),
      });
      renderMessages();
      saveChatMessages();
      
      // 更新好感度显示
      setTimeout(() => {
        loadFavorability(currentRole.roleName);
      }, 500); // 短暂延迟以确保后端处理完成
    } else {
      alert(result.message || "模型回复失败，请检查配置");
      // 即使出错也尝试更新好感度
      loadFavorability(currentRole.roleName);
    }
  } catch (error) {
    console.error("模型回复失败:", error);
    alert("模型回复失败，请检查后端服务或配置");
  }
}

function handleKeyPress(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
}

async function resetChat() {
  if (!currentRole) {
    alert("请先选择一个角色");
    return;
  }

  if (confirm("确定要重置与当前角色的对话吗？")) {
    chatMessages = [];
    renderMessages();
    saveChatMessages();
    addSystemMessage(currentRole.greeting || "对话已重置，我们重新开始吧~");
  }
}



function logout() {
  if (confirm("确定要退出登录吗？")) {
    localStorage.removeItem("currentUser");
    window.location.href = "index.html";
  }
}

// 切换模型配置面板
function toggleModelConfigPanel() {
  const panel = document.getElementById("modelConfigPanel");
  const isVisible = panel.style.display !== "none";
  
  if (isVisible) {
    panel.style.display = "none";
  } else {
    // 填充当前配置
    loadCurrentModelConfig();
    panel.style.display = "block";
  }
}

// 加载当前模型配置到表单
function loadCurrentModelConfig() {
  if (!currentUser) {
    return;
  }

  const cached = JSON.parse(
    localStorage.getItem(`modelConfig_${currentUser.userId}`) || "{}",
  );
  document.getElementById("modelBaseUrlDropdown").value = cached.baseUrl || "";
  document.getElementById("modelNameDropdown").value = cached.model || "";
  document.getElementById("modelApiKeyDropdown").value = "";
}

// 保存模型配置
async function saveModelConfigDropdown(event) {
  event.preventDefault();

  const baseUrl = document.getElementById("modelBaseUrlDropdown").value.trim();
  const model = document.getElementById("modelNameDropdown").value.trim();
  const apiKey = document.getElementById("modelApiKeyDropdown").value.trim();

  if (!baseUrl || !model || !apiKey) {
    alert("请完整填写 Base URL、模型名和 API Key");
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/model/config`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: currentUser.userId,
        baseUrl: baseUrl,
        apiKey: apiKey,
        model: model,
      }),
    });

    const result = await response.json();
    if (result.code === 200) {
      toggleModelConfigPanel();
      alert("模型配置已保存到后端");
    } else {
      alert("保存失败: " + result.message);
    }
  } catch (error) {
    console.error("保存模型配置失败:", error);
    alert("保存失败，请检查后端服务是否启动");
  }
}

// ==================== 记忆管理功能 ====================
function showMemoryPanel() {
  if (!currentRole) {
    alert("请先选择一个角色");
    return;
  }
  document.getElementById("memoryPanel").style.display = "flex";
  loadMemories();
}

function closeMemoryPanel() {
  document.getElementById("memoryPanel").style.display = "none";
}

async function loadMemories() {
  try {
    if (USE_MOCK_DATA) {
      // 模拟数据模式下初始化为空数组
      memories = [];
    } else {
      const response = await fetch(
        `${API_BASE_URL}/memory?userId=${currentUser.userId}&roleId=${currentRole.roleId}`,
      );
      const result = await response.json();
      if (result.code === 200) {
        memories = result.data;
      }
    }
    renderMemories();
  } catch (error) {
    console.error("加载记忆失败:", error);
  }
}

function renderMemories() {
  const memoryListEl = document.getElementById("memoryList");
  if (!memoryListEl) return;

  if (memories.length === 0) {
    memoryListEl.innerHTML =
      '<p style="text-align:center;color:#999;">暂无记忆</p>';
    return;
  }

  memoryListEl.innerHTML = memories
    .map(
      (mem) => `
        <div class="memory-item">
            <div class="memory-content">
                ${mem.content}
                <span class="memory-importance ${mem.importance}">
                    ${getImportanceText(mem.importance)}
                </span>
            </div>
            <button class="memory-delete" onclick="deleteMemoryById('${mem.memoryId}')">删除</button>
        </div>
    `,
    )
    .join("");
}

function getImportanceText(importance) {
  const map = { high: "高", medium: "中", low: "低" };
  return map[importance] || importance;
}

async function addMemory() {
  const content = document.getElementById("memoryContent").value.trim();
  const importance = document.getElementById("memoryImportance").value;

  if (!content) {
    alert("请输入记忆内容");
    return;
  }

  try {
    if (USE_MOCK_DATA) {
      memories.push({
        memoryId: "m_" + Date.now(),
        content: content,
        importance: importance,
      });
      document.getElementById("memoryContent").value = "";
      renderMemories();
    } else {
      const response = await fetch(`${API_BASE_URL}/memory/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.userId,
          roleId: currentRole.roleId,
          content: content,
          importance: importance,
        }),
      });
      const result = await response.json();
      if (result.code === 200) {
        document.getElementById("memoryContent").value = "";
        loadMemories();
      }
    }
  } catch (error) {
    console.error("添加记忆失败:", error);
  }
}

async function deleteMemoryById(memoryId) {
  if (!confirm("确定要删除这条记忆吗？")) return;

  try {
    if (USE_MOCK_DATA) {
      memories = memories.filter((m) => m.memoryId !== memoryId);
      renderMemories();
    } else {
      const response = await fetch(`${API_BASE_URL}/memory/${memoryId}`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (result.code === 200) {
        loadMemories();
      }
    }
  } catch (error) {
    console.error("删除记忆失败:", error);
  }
}

// ==================== 工具函数 ====================
function formatTime(date) {
  if (!date) return "";
  const d = new Date(date);
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

// ==================== 角色管理功能 ====================
// 显示新建角色模态框
function showCreateRoleModal() {
  document.getElementById("createRoleModal").style.display = "flex";
  // 清空表单
  document.getElementById("roleName").value = "";
  document.getElementById("roleAvatarType").value = "emoji";
  document.getElementById("roleAvatar").value = "";
  document.getElementById("roleAvatarImage").value = "";
  document.getElementById("rolePrompt").value = "";
  document.getElementById("roleGreeting").value = "";
  document.getElementById("roleAvatarPreview").style.display = "none";
  
  // 清空所有模板字段
  document.getElementById("tplIdentity").value = "";
  document.getElementById("tplPersonalitySurface").value = "";
  document.getElementById("tplPersonalityDeep").value = "";
  document.getElementById("tplUserProfile").value = "";
  document.getElementById("tplTone").value = "";
  document.getElementById("tplConflict").value = "";
  document.getElementById("tplLanguage").value = "";
  document.getElementById("tplEmotion").value = "";
  document.getElementById("tplSensory").value = "";
  document.getElementById("tplOpening").value = "";
  
  toggleAvatarInput();
}

// 切换头像输入类型
function toggleAvatarInput() {
  const avatarType = document.getElementById("roleAvatarType").value;
  if (avatarType === "emoji") {
    document.getElementById("emojiInputGroup").style.display = "block";
    document.getElementById("imageInputGroup").style.display = "none";
  } else {
    document.getElementById("emojiInputGroup").style.display = "none";
    document.getElementById("imageInputGroup").style.display = "block";
  }
}

// 预览角色头像
function previewRoleAvatar(event) {
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      const preview = document.getElementById("roleAvatarPreview");
      preview.style.backgroundImage = `url(${e.target.result})`;
      preview.style.display = "block";
    };
    reader.readAsDataURL(file);
  }
}

// 关闭新建角色模态框
function closeCreateRoleModal() {
  document.getElementById("createRoleModal").style.display = "none";
}

// 处理创建角色
async function handleCreateRole(event) {
  event.preventDefault();

  const roleName = document.getElementById("roleName").value.trim();
  const avatarType = document.getElementById("roleAvatarType").value;
  const rolePrompt = document.getElementById("rolePrompt").value.trim();
  const roleGreeting =
    document.getElementById("roleGreeting").value.trim() ||
    "你好！很高兴认识你~";

  // 角色名称是唯一必填项，其他字段都可以为空
  if (!roleName) {
    alert("请填写角色名称");
    return;
  }

  let avatarData = null;

  // 处理头像
  if (avatarType === "emoji") {
    avatarData = document.getElementById("roleAvatar").value.trim() || "🤖";
  } else {
    const imageFile = document.getElementById("roleAvatarImage").files[0];
    if (imageFile) {
      try {
        // 压缩图片
        avatarData = await compressImage(imageFile, 200, 0.7);
        console.log(
          "角色头像压缩后大小:",
          (avatarData.length / 1024).toFixed(1),
          "KB",
        );
      } catch (error) {
        console.error("头像处理失败:", error);
        alert("头像处理失败：" + error.message);
        return;
      }
    } else {
      avatarData = "🤖";
    }
  }

  // 获取所有可选的模板字段
  const tplIdentity = document.getElementById("tplIdentity").value.trim();
  const tplPersonalitySurface = document.getElementById("tplPersonalitySurface").value.trim();
  const tplPersonalityDeep = document.getElementById("tplPersonalityDeep").value.trim();
  const tplUserProfile = document.getElementById("tplUserProfile").value.trim();
  const tplTone = document.getElementById("tplTone").value.trim();
  const tplConflict = document.getElementById("tplConflict").value.trim();
  const tplLanguage = document.getElementById("tplLanguage").value.trim();
  const tplEmotion = document.getElementById("tplEmotion").value.trim();
  const tplSensory = document.getElementById("tplSensory").value.trim();
  const tplOpening = document.getElementById("tplOpening").value.trim();

  const newRole = {
    roleId: "custom_" + Date.now(),
    roleName: roleName,
    avatarUrl: avatarData,
    avatarType: avatarType, // 'emoji' 或 'image'
    personaPrompt: rolePrompt,
    greeting: roleGreeting,
    // 添加所有可选的模板字段
    identity: tplIdentity || null,
    personalitySurface: tplPersonalitySurface || null,
    personalityDeep: tplPersonalityDeep || null,
    userProfile: tplUserProfile || null,
    tone: tplTone || null,
    conflict: tplConflict || null,
    languageStyle: tplLanguage || null,
    emotion: tplEmotion || null,
    sensoryDetails: tplSensory || null,
    openingScene: tplOpening || null,
    createdBy: currentUser.userId,
    createdAt: new Date().toISOString(),
  };

  myRoles.push(newRole);
  saveMyRoles();

  closeCreateRoleModal();
  renderMyRoles();

  // 提示用户是否开始聊天
  if (confirm("角色创建成功！是否现在开始聊天？")) {
    switchTab("chat");
    setTimeout(() => {
      selectRole(newRole.roleId);
    }, 100);
  }
}

// 渲染我的角色列表
function renderMyRoles() {
  const rolesGridEl = document.getElementById("myRolesGrid");
  if (!rolesGridEl) return;

  if (myRoles.length === 0) {
    rolesGridEl.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: #8b8b9b;">
                <div style="font-size: 64px; margin-bottom: 20px; opacity: 0.5;">🎭</div>
                <p style="font-size: 18px; margin-bottom: 10px; color: #6a6a7a;">还没有创建任何角色</p>
                <p style="font-size: 14px; color: #8b8b9b;">点击顶部“新建角色”按钮开始创建吧！</p>
            </div>
        `;
    return;
  }

  rolesGridEl.innerHTML = myRoles
    .map((role) => {
      // 判断是否为图片头像
      const isImage =
        role.avatarType === "image" ||
        (role.avatarUrl && role.avatarUrl.startsWith("data:image"));

      return `
            <div class="role-card" onclick="showRoleDetail('${role.roleId}')">
                <div class="role-card-header">
                    ${isImage
                      ? `<img src="${role.avatarUrl}" class="role-card-avatar-img" alt="${role.roleName}">`
                      : `<div class="role-card-avatar">${role.avatarUrl || "🤖"}</div>`
                    }
                    <div class="role-card-info">
                        <h3>${role.roleName}</h3>
                        <p>创建于 ${formatDate(role.createdAt)}</p>
                    </div>
                </div>
                <div class="role-card-prompt">${role.personaPrompt || '暂无设定'}</div>
                <div class="role-card-actions">
                    <button class="btn-chat-now" onclick="startChatWithRole('${role.roleId}'); event.stopPropagation();">开始聊天</button>
                    <button class="btn-delete-role" onclick="deleteRole('${role.roleId}'); event.stopPropagation();">删除</button>
                </div>
            </div>
        `;
    })
    .join("");
}

// 格式化日期
function formatDate(dateString) {
  if (!dateString) return "未知";
  const date = new Date(dateString);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// 与角色开始聊天
function startChatWithRole(roleId) {
  switchTab("chat");
  setTimeout(() => {
    // 找到对应的角色元素并触发点击
    const allRoles = [...roles, ...myRoles];
    const role = allRoles.find((r) => r.roleId === roleId);
    if (role) {
      currentRole = role;

      // 判断是否为图片头像
      const isImage =
        role.avatarType === "image" ||
        (role.avatarUrl && role.avatarUrl.startsWith("data:image"));

      // 更新聊天头部
      const chatRoleAvatarEl = document.getElementById("chatRoleAvatar");
      if (isImage) {
        chatRoleAvatarEl.innerHTML = `<img src="${role.avatarUrl}" class="role-avatar-img" alt="${role.roleName}">`;
      } else {
        chatRoleAvatarEl.textContent = role.avatarUrl || "🤖";
        chatRoleAvatarEl.className = "role-avatar";
      }

      document.getElementById("chatRoleName").textContent = role.roleName;
      document.getElementById("favorabilityDisplay").textContent = "好感度: 50";
      document.getElementById("emotionDisplay").textContent = "情绪: 平静";

      // 设置聊天背景图
      setupChatBackground();

      chatMessages = [];
      renderMessages();
      addSystemMessage(role.greeting || "你好！很高兴和你聊天~");
    }
  }, 100);
}

// 删除角色
function deleteRole(roleId) {
  if (!confirm("确定要删除这个角色吗？此操作不可恢复。")) {
    return;
  }

  myRoles = myRoles.filter((r) => r.roleId !== roleId);
  saveMyRoles();
  renderMyRoles();
}

// 显示角色详情
function showRoleDetail(roleId) {
  const role = myRoles.find(r => r.roleId === roleId);
  if (!role) {
    alert("角色不存在！");
    return;
  }

  // 填充详情模态框
  const detailAvatarEl = document.getElementById("detailAvatar");
  const isImage = role.avatarType === "image" || (role.avatarUrl && role.avatarUrl.startsWith("data:image"));
  
  if (isImage) {
    // 如果是图片头像，使用img标签
    detailAvatarEl.innerHTML = `<img src="${role.avatarUrl}" style="width: 100%; height: 100%; border-radius: 50%;" alt="${role.roleName}">`;
  } else {
    // 如果是emoji头像，直接设置文本
    detailAvatarEl.innerHTML = role.avatarUrl;
  }
  
  document.getElementById("detailRoleName").textContent = role.roleName;
  document.getElementById("detailCreatedTime").textContent = "创建时间：" + formatDate(role.createdAt);
  document.getElementById("detailPrompt").textContent = role.personaPrompt || "暂无设定";
  
  // 填充模板字段
  document.getElementById("detailIdentity").textContent = role.identity || "-";
  document.getElementById("detailPersonalitySurface").textContent = role.personalitySurface || "-";
  document.getElementById("detailPersonalityDeep").textContent = role.personalityDeep || "-";
  document.getElementById("detailUserProfile").textContent = role.userProfile || "-";
  document.getElementById("detailTone").textContent = role.tone || "-";
  document.getElementById("detailConflict").textContent = role.conflict || "-";
  document.getElementById("detailLanguageStyle").textContent = role.languageStyle || "-";
  document.getElementById("detailEmotion").textContent = role.emotion || "-";
  document.getElementById("detailSensoryDetails").textContent = role.sensoryDetails || "-";
  document.getElementById("detailOpeningScene").textContent = role.openingScene || "-";
  document.getElementById("detailGreeting").textContent = role.greeting || "-";

  // 显示模态框
  document.getElementById("roleDetailModal").style.display = "flex";
}

// 关闭角色详情模态框
function closeRoleDetailModal() {
  document.getElementById("roleDetailModal").style.display = "none";
}

// ==================== 个人资料功能 ====================
function loadProfile() {
  if (!currentUser) return;

  document.getElementById("profileNickname").textContent =
    currentUser.nickname || currentUser.userId;
  document.getElementById("profileUserId").textContent =
    "@" + currentUser.userId;
  document.getElementById("profileBio").textContent =
    currentUser.bio || "暂无简介";
  document.getElementById("profileRelationStage").textContent =
    getRelationStageText(currentUser.relationStage);

  if (currentUser.avatar) {
    const avatarEl = document.getElementById("profileAvatar");
    avatarEl.style.backgroundImage = `url(${currentUser.avatar})`;
    avatarEl.style.backgroundSize = "cover";
    avatarEl.style.backgroundPosition = "center";
    avatarEl.textContent = "";
    
    const avatarEditable = document.getElementById("profileAvatarEditable");
    if (avatarEditable) {
      avatarEditable.src = currentUser.avatar;
    }
  }

  document.getElementById("editNickname").value = currentUser.nickname || "";
  document.getElementById("editBirthday").value = currentUser.birthday || "";
  document.getElementById("editConstellation").value = currentUser.constellation || "";
  document.getElementById("editGender").value = currentUser.gender || "";
  document.getElementById("editAge").value = currentUser.age || "";
  document.getElementById("editBio").value = currentUser.bio || "";
  document.getElementById("editRelationStage").value = currentUser.relationStage || "initial";

  renderCreatedRolesList();
}

function toggleProfileDetails() {
  const detailsEl = document.getElementById("profileDetailsExpanded");
  const expandIcon = document.querySelector(".expand-icon");
  
  if (detailsEl.style.display === "none") {
    detailsEl.style.display = "block";
    if (expandIcon) expandIcon.textContent = "▼";
  } else {
    detailsEl.style.display = "none";
    if (expandIcon) expandIcon.textContent = "＞";
  }
}

function editField(field) {
  if (field === "avatar") {
    document.getElementById("avatarUpload").click();
  }
}

function handleAvatarUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const avatarEditable = document.getElementById("profileAvatarEditable");
    if (avatarEditable) {
      avatarEditable.src = e.target.result;
    }
    currentUser.avatar = e.target.result;
  };
  reader.readAsDataURL(file);
}

function cancelEditProfile() {
  loadProfile();
  toggleProfileDetails();
}

async function saveProfileChanges() {
  if (!currentUser) return;

  const nickname = document.getElementById("editNickname").value.trim();
  const birthday = document.getElementById("editBirthday").value;
  const constellation = document.getElementById("editConstellation").value;
  const gender = document.getElementById("editGender").value;
  const age = document.getElementById("editAge").value;
  const bio = document.getElementById("editBio").value.trim();
  const relationStage = document.getElementById("editRelationStage").value;

  if (!nickname) {
    alert("昵称不能为空");
    return;
  }

  const updateData = {
    userId: currentUser.userId,
    nickname: nickname,
    birthday: birthday,
    zodiac: constellation,
    gender: gender,
    age: age ? parseInt(age) : null,
    bio: bio,
    relationStage: relationStage
  };

  try {
    const response = await fetch(`${API_BASE_URL}/user/update`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updateData)
    });

    const result = await response.json();

    if (result.code === 200) {
      currentUser.nickname = nickname;
      currentUser.birthday = birthday;
      currentUser.zodiac = constellation;
      currentUser.gender = gender;
      currentUser.age = age ? parseInt(age) : null;
      currentUser.bio = bio;
      currentUser.relationStage = relationStage;

      localStorage.setItem("currentUser", JSON.stringify(currentUser));

      loadProfile();
      toggleProfileDetails();
      alert("保存成功！");
    } else {
      alert("保存失败: " + result.message);
    }
  } catch (error) {
    console.error("保存失败:", error);
    alert("保存失败，请检查后端服务是否启动");
  }
}

// 获取关系阶段文本
function getRelationStageText(stage) {
  const stageMap = {
    initial: "初始阶段",
    acquaintance: "相识阶段",
    friend: "朋友阶段",
    close_friend: "密友阶段",
    intimate: "亲密阶段",
  };
  return stageMap[stage] || "初始阶段";
}

// 渲染创建的角色列表
function renderCreatedRolesList() {
  const createdRolesListEl = document.getElementById("createdRolesList");
  if (!createdRolesListEl) return;

  if (myRoles.length === 0) {
    createdRolesListEl.innerHTML =
      '<p style="color: #999; text-align: center; padding: 30px;">还没有创建任何角色</p>';
    return;
  }

  createdRolesListEl.innerHTML = myRoles
    .map((role) => {
      // 判断是否为图片头像
      const isImage =
        role.avatarType === "image" ||
        (role.avatarUrl && role.avatarUrl.startsWith("data:image"));

      return `
            <div class="created-role-item" onclick="startChatWithRole('${role.roleId}')">
                <div class="created-role-header">
                    ${
                      isImage
                        ? `<img src="${role.avatarUrl}" class="chat-role-item-avatar-img" alt="${role.roleName}">`
                        : `<span class="created-role-avatar">${role.avatarUrl || "🤖"}</span>`
                    }
                    <span class="created-role-name">${role.roleName}</span>
                </div>
                <div class="created-role-prompt">${role.personaPrompt}</div>
            </div>
        `;
    })
    .join("");
}

// ==================== 用户管理功能（仅管理员） ====================
async function loadUsers() {
  if (currentUser.userId !== "admin" && !currentUser.isAdmin) {
    alert("无权访问此页面");
    switchTab("chat");
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/user/list`);
    const result = await response.json();

    if (result.code === 200) {
      users = result.data;
    } else {
      console.error("获取用户列表失败:", result.message);
      alert("获取用户列表失败: " + result.message);
      users = [];
    }
  } catch (error) {
    console.error("加载用户失败:", error);
    alert("加载用户失败，请检查后端服务是否启动");
    users = [];
  }

  renderUsersTable();
}

// 渲染用户表格
function renderUsersTable() {
  const tableBodyEl = document.getElementById("usersTableBody");
  if (!tableBodyEl) return;

  if (users.length === 0) {
    tableBodyEl.innerHTML =
      '<tr><td colspan="5" style="text-align: center; color: #999; padding: 40px;">暂无用户数据</td></tr>';
    return;
  }

  tableBodyEl.innerHTML = users
    .map(
      (user) => `
        <tr>
            <td>${user.userId}</td>
            <td>${user.nickname || "暂无昵称"}</td>
            <td>${user.bio || "暂无简介"}</td>
            <td>${getRelationStageText(user.relationStage)}</td>
            <td>
                <button class="user-action-btn btn-view-user" onclick="viewUser('${user.userId}')">查看</button>
                <button class="user-action-btn btn-delete-user" onclick="deleteUser('${user.userId}')">删除</button>
            </td>
        </tr>
    `,
    )
    .join("");
}

// 查看用户详情
function viewUser(userId) {
  const user = users.find((u) => u.userId === userId);
  if (!user) {
    alert("用户不存在");
    return;
  }

  const userInfo = `
用户ID: ${user.userId}
昵称: ${user.nickname || "-"}
简介: ${user.bio || "-"}
关系阶段: ${getRelationStageText(user.relationStage)}
注册时间: ${user.createdAt ? formatDate(user.createdAt) : "-"}
    `.trim();

  alert(userInfo);
}

// 删除用户
async function deleteUser(userId) {
  if (userId === currentUser.userId) {
    alert("不能删除当前登录的用户");
    return;
  }

  if (!confirm(`确定要删除用户 "${userId}" 吗？此操作不可恢复。`)) {
    return;
  }

  try {
    // 调用后端API删除用户
    const response = await fetch(`${API_BASE_URL}/user/${userId}`, {
      method: "DELETE",
    });
    const result = await response.json();

    if (result.code === 200) {
      // 从本地列表中移除
      users = users.filter((u) => u.userId !== userId);
      renderUsersTable();
      alert("用户删除成功");
    } else {
      alert("删除失败: " + result.message);
    }
  } catch (error) {
    console.error("删除用户失败:", error);
    alert("删除失败，请检查网络连接");
  }
}

// ==================== 可拖动布局功能 ====================
function initResizableLayout() {
  const handles = document.querySelectorAll('.resize-handle');
  let isResizing = false;
  let currentHandle = null;
  let startX = 0;
  let startWidth = 0;
  let currentPanel = null;

  handles.forEach(handle => {
    handle.addEventListener('mousedown', (e) => {
      isResizing = true;
      currentHandle = handle;
      startX = e.pageX;
      
      const resizeType = handle.getAttribute('data-resize');
      if (resizeType === 'sidebar') {
        currentPanel = document.getElementById('chatSidebar');
      } else if (resizeType === 'area') {
        currentPanel = document.getElementById('chatArea');
      }
      
      startWidth = currentPanel.offsetWidth;
      handle.classList.add('dragging');
      e.preventDefault();
    });
  });

  document.addEventListener('mousemove', (e) => {
    if (!isResizing || !currentPanel) return;
    
    const deltaX = e.pageX - startX;
    const resizeType = currentHandle.getAttribute('data-resize');
    
    let newWidth;
    if (resizeType === 'sidebar') {
      // 侧边栏：向右拖动增加宽度
      newWidth = startWidth + deltaX;
      newWidth = Math.max(200, Math.min(500, newWidth)); // 限制范围
      currentPanel.style.width = newWidth + 'px';
    } else if (resizeType === 'area') {
      // 聊天区域：向左拖动增加宽度（负值）
      newWidth = startWidth - deltaX;
      newWidth = Math.max(400, Math.min(1200, newWidth)); // 限制范围
      currentPanel.style.width = newWidth + 'px';
    }
  });

  document.addEventListener('mouseup', () => {
    if (isResizing && currentHandle) {
      currentHandle.classList.remove('dragging');
    }
    isResizing = false;
    currentHandle = null;
    currentPanel = null;
  });
}

// ==================== 切换教程/聊天界面 ====================
function showChatInterface() {
  const tutorialView = document.getElementById('tutorialView');
  const chatInterface = document.getElementById('chatInterface');
  
  if (tutorialView) tutorialView.style.display = 'none';
  if (chatInterface) chatInterface.style.display = 'flex';
}

function showTutorialView() {
  const tutorialView = document.getElementById('tutorialView');
  const chatInterface = document.getElementById('chatInterface');
  
  if (tutorialView) tutorialView.style.display = 'flex';
  if (chatInterface) chatInterface.style.display = 'none';
}

// ==================== 角色详情功能 ====================
function showRoleDetails() {
  if (!currentRole) return;
  
  const modal = document.getElementById('roleDetailsModal');
  if (!modal) return;
  
  // 填充基本信息
  document.getElementById('detailRoleName').textContent = currentRole.roleName || '--';
  document.getElementById('detailRoleDesc').textContent = currentRole.personaPrompt || '暂无简介';
  
  // 填充好感度
  const favorability = currentRole.favorability || 50;
  document.getElementById('detailFavorabilityBar').style.width = favorability + '%';
  document.getElementById('detailFavorabilityValue').textContent = favorability + '/100';
  
  // 填充情绪状态
  const emotion = currentRole.emotion || '平静';
  const emotionIcon = getEmotionIcon(emotion);
  document.getElementById('detailEmotionIcon').textContent = emotionIcon;
  document.getElementById('detailEmotionText').textContent = emotion;
  
  // 填充长期记忆
  loadRoleMemories();
  
  modal.style.display = 'flex';
}

function closeRoleDetailsModal() {
  const modal = document.getElementById('roleDetailsModal');
  if (modal) modal.style.display = 'none';
}

function getEmotionIcon(emotion) {
  const icons = {
    '开心': '😊',
    '平静': '😌',
    '难过': '😢',
    '生气': '😠',
    '惊讶': '😲',
    '害羞': '😊',
    '兴奋': '😆'
  };
  return icons[emotion] || '😌';
}

async function loadRoleMemories() {
  const memoryListEl = document.getElementById('detailMemoryList');
  if (!memoryListEl || !currentUser || !currentRole) return;
  
  try {
    const response = await fetch(`${API_BASE_URL}/memory/list?userId=${currentUser.userId}&roleName=${encodeURIComponent(currentRole.roleName)}`);
    const result = await response.json();
    
    if (result.code === 200 && result.data && result.data.length > 0) {
      memoryListEl.innerHTML = result.data.map(memory => `
        <div class="memory-item">
          <div class="memory-content">
            <span>${memory.content}</span>
            <span class="memory-importance ${memory.importance || 'medium'}">${getImportanceLabel(memory.importance)}</span>
          </div>
        </div>
      `).join('');
    } else {
      memoryListEl.innerHTML = '<p class="empty-memory">暂无记忆</p>';
    }
  } catch (error) {
    console.error('加载记忆失败:', error);
    memoryListEl.innerHTML = '<p class="empty-memory">暂无记忆</p>';
  }
}

function getImportanceLabel(importance) {
  const labels = {
    'high': '重要',
    'medium': '一般',
    'low': '轻微'
  };
  return labels[importance] || '一般';
}
// ==================== ���챳������ ====================
// �л������������
function toggleBackgroundPanel() {
  const panel = document.getElementById('backgroundPanel');
  const isVisible = panel.style.display !== 'none';
  
  if (isVisible) {
    panel.style.display = 'none';
  } else {
    panel.style.display = 'block';
  }
}

// ��������ͼƬ�ϴ�
function handleBackgroundImage(input) {
  const file = input.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      // �����������򱳾�
      const chatArea = document.querySelector('.chat-area');
      chatArea.style.backgroundImage = url();
      chatArea.style.backgroundColor = 'transparent'; // ȷ������ɫ͸��
      
      // ���浽���ش洢
      localStorage.setItem('chatBackground', e.target.result);
      showMessage('����ͼƬ���óɹ���', 'success');
    };
    reader.readAsDataURL(file);
  }
}

// ����Ԥ�豳��
function setPresetBackground(type) {
  let bgColor = '';
  
  switch(type) {
    case 'light-blue':
      bgColor = 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)';
      break;
    case 'warm':
      bgColor = 'linear-gradient(135deg, #fdfcfb 0%, #e2d1c3 100%)';
      break;
    case 'purple':
      bgColor = 'linear-gradient(135deg, #d3ccea 0%, #a3b1e0 100%)';
      break;
    case 'green-blue':
      bgColor = 'linear-gradient(135deg, #c5e3bf 0%, #a2d6f9 100%)';
      break;
    default:
      bgColor = '#FDF6E3'; // Ĭ��ǳ��ɫ
  }
  
  // �����������򱳾�
  const chatArea = document.querySelector('.chat-area');
  chatArea.style.background = bgColor;
  
  // ���浽���ش洢
  localStorage.setItem('chatBackground', bgColor);
  showMessage('�������óɹ���', 'success');
}

// �Ƴ�����
function removeBackground() {
  const chatArea = document.querySelector('.chat-area');
  chatArea.style.backgroundImage = 'none';
  chatArea.style.background = '#FDF6E3'; // �ָ�Ĭ�ϱ���ɫ
  
  // �ӱ��ش洢���Ƴ���������
  localStorage.removeItem('chatBackground');
  showMessage('�������Ƴ���', 'info');
}

// ���ر���ı���
function loadSavedBackground() {
  const savedBg = localStorage.getItem('chatBackground');
  if (savedBg) {
    const chatArea = document.querySelector('.chat-area');
    if (savedBg.startsWith('linear-gradient') || savedBg.startsWith('#')) {
      chatArea.style.background = savedBg;
    } else {
      chatArea.style.backgroundImage = url();
      chatArea.style.backgroundColor = 'transparent';
    }
  }
}

// 加载好感度
async function loadFavorability(roleName) {
  if (!currentUser || !roleName) {
    console.error('用户或角色信息缺失');
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/favorability/get?userId=${encodeURIComponent(currentUser.userId)}&roleName=${encodeURIComponent(roleName)}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      }
    });

    const result = await response.json();
    
    if (result.code === 200) {
      const affinity = result.data;
      // 更新好感度显示
      document.getElementById("favorabilityDisplay").textContent = `好感度: ${affinity.toFixed(1)}`;
      document.getElementById("currentFavorability").textContent = `${affinity.toFixed(1)}`;
      
      // 根据好感度设置情绪显示
      let emotionText = "";
      if (affinity >= 8) {
        emotionText = "极度开心";
      } else if (affinity >= 5) {
        emotionText = "非常开心";
      } else if (affinity >= 2) {
        emotionText = "很开心";
      } else if (affinity > 0) {
        emotionText = "开心";
      } else if (affinity === 0) {
        emotionText = "平静";
      } else if (affinity > -2) {
        emotionText = "稍有不悦";
      } else if (affinity > -5) {
        emotionText = "不太高兴";
      } else if (affinity > -8) {
        emotionText = "心情低落";
      } else {
        emotionText = "极度不满";
      }
      
      document.getElementById("emotionDisplay").textContent = `情绪: ${emotionText}`;
    } else {
      console.error('获取好感度失败:', result.message);
      // 出错时仍显示默认值
      document.getElementById("favorabilityDisplay").textContent = "好感度: 0.0";
      document.getElementById("emotionDisplay").textContent = "情绪: 平静";
    }
  } catch (error) {
    console.error('获取好感度时发生错误:', error);
    // 出错时仍显示默认值
    document.getElementById("favorabilityDisplay").textContent = "好感度: 0.0";
    document.getElementById("emotionDisplay").textContent = "情绪: 平静";
  }
}