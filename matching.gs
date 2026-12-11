function doGet(e) {
  return createRes("success", "GAS API is working");
}

const SITE_URL = "https://lqzayu.github.io/Heiko-Matching/";
const FIREBASE_DATABASE_URL = PropertiesService.getScriptProperties().getProperty("FIREBASE_DATABASE_URL") || "https://heiko-matching-chat-default-rtdb.asia-southeast1.firebasedatabase.app";

const ADMIN_USER_ID = "admin";
const WEB_PUSH_SHEET = "Web通知";
// LINE からの返信。LINE の署名は GAS では確かめられないため、Webhook の URL に付けた合言葉（スクリプトプロパティ LINE_WEBHOOK_TOKEN）で確認する
const LINE_REPLY_SECONDS = 600;        // 返信する相手を選んでから、この時間内に送った文章を届ける
const LINE_PARTNER_CHOICES = 12;
const LINE_SEND_LIMIT_PER_10_MIN = 30;
// ユーザIDの変更。なりすましや通報逃れに使われないように、回数を制限して記録を残す
const ID_CHANGE_LOG_SHEET = "ID変更記録";
const ID_CHANGE_LOG_HEADERS = ["日時", "変更前", "変更後", "状態"];
const ID_CHANGE_INTERVAL_DAYS = 30;
// IDを変えたときに書き換える記録：シート名と、ユーザーIDが入る列（0から数える）。ユーザーのシートは最後に書き換える。
// 問い合わせと会話閲覧ログは、その時点の記録なので書き換えない
const USER_ID_SHEETS = [
  ["募集", [5]], ["チャット", [0, 1]], ["chat-copy", [0, 1]], ["チャット非表示", [0, 1]], ["ブロック", [0, 1]], ["AIログ", [2]], ["JM計算", [0]],
  ["リアクション", [1, 2]], ["LINE連携", [0]], ["オンライン状況", [0]], ["お知らせ既読", [0]], ["通報", [1, 2, 4]], ["メモ", [0]]
];
// 通知の送り先は書き換えずに消す（変更後にログインし直して、もう一度オンにする）
const USER_ID_RESET_SHEETS = [["Web通知", [0]], ["Android通知", [0]]];
// 利用規約・プライバシーポリシーの版。内容を改定したら日付を更新する（登録した人がどの版に同意したかを記録する）
const TERMS_VERSION = "2026-11-27";
// 運営からのお知らせと、利用者ごとにどこまで読んだか
const ANNOUNCEMENT_SHEET = "お知らせ";
const ANNOUNCEMENT_HEADERS = ["お知らせID", "配信日時", "タイトル", "本文", "状態", "対象", "画像JSON", "宛先JSON"];
const ANNOUNCEMENT_IMAGE_LIMIT = 3;
const ANNOUNCEMENT_TEACHERS = "先生";   // 対象の列がこの値なら先生だけに表示する。空欄や「全員」は全員向け
const ANNOUNCEMENT_SELECTED = "指定";   // 宛先の列にあるユーザーだけに表示する
const ANNOUNCEMENT_RECIPIENT_LIMIT = 200;
const ANNOUNCEMENT_READ_SHEET = "お知らせ既読";
const ANNOUNCEMENT_LIST_LIMIT = 20;
// 管理者が会話を閲覧した記録（アプリからは消せない）
const VIEW_LOG_SHEET = "会話閲覧ログ";
const VIEW_LOG_HEADERS = ["閲覧日時", "利用者A", "利用者B", "閲覧の理由", "表示した件数"];
const VIEW_MESSAGE_LIMIT = 500;
// 削除したアカウントのIDは二度と登録させない（同じIDの別の人に、前の人の会話などが見えないようにする）
const RETIRED_ID_SHEET = "削除済みID";
const RETIRED_ID_HEADERS = ["IDの照合値", "記録日時", "状態"];
const UNAVAILABLE_ID_MESSAGE = "このユーザーIDは使用できません。別のIDを選んでください";
// アカウント削除で消す記録：シート名と、ユーザーIDが入る列（0から数える）。
// 通報・問い合わせ・chat-copy は、嫌がらせなどの確認に使う記録なので残す
const USER_DATA_SHEETS = [
  ["募集", [5]], ["チャット", [0, 1]], ["チャット非表示", [0, 1]], ["ブロック", [0, 1]], ["AIログ", [2]], ["JM計算", [0]],
  ["リアクション", [1, 2]], ["LINE連携", [0]], ["オンライン状況", [0]], ["Web通知", [0]], ["Android通知", [0]], ["Android通知ログ", [1]], ["お知らせ既読", [0]], ["メモ", [0]]
];
// ここにIDが残っていれば、以前だれかが使ったIDとみなす
const USED_ID_TRACE_SHEETS = [
  ["チャット", [0, 1]], ["chat-copy", [0, 1]], ["チャット非表示", [0, 1]], ["ブロック", [0, 1]], ["AIログ", [2]],
  ["JM計算", [0]], ["リアクション", [1, 2]], ["LINE連携", [0]], ["通報", [1, 2]], ["メモ", [0]]
];
// クイックリアクションはチャットとは別に保存し、プッシュ通知やLINEは送らない
const REACTION_SHEET = "リアクション";
// ホームのメモ
const MEMO_SHEET = "メモ";
const MEMO_LIMIT = 2000;
// 募集・メッセージ・メモの書き込みで、順番を待つ上限
const WRITE_LOCK_WAIT_MS = 25000;
// 顔認証でパスワードも確認するか。発表用に一時的にオフ（顔写真などで他人が入れる可能性があるので、発表後は true に戻し、index.html もパスワードを送る形に戻す）
const FACE_LOGIN_REQUIRES_PASSWORD = false;
const REACTION_HEADERS = ["リアクションID", "送信者", "受信者", "内容", "日時", "状態"];
const REACTION_TYPES = ["気になる！", "一緒に勉強したい！", "質問したい！"];
const REACTION_SHOW_DAYS = 7;   // 受け取った人の画面に表示する日数
const REACTION_KEEP_DAYS = 30;  // これより古い記録は消していく
const RECRUITMENT_DURATION_MINUTES = [15, 30, 45, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720, 780, 840, 900, 960, 1020, 1080, 1140, 1200, 1260, 1320, 1380, 1440];
const ONLINE_TIMEOUT_MS = 90 * 1000;
const AI_DAILY_LIMIT = 5;
const AI_SESSION_LIMIT = 2;
const USER_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const SCHOOL_GRADES = ["1年", "2年", "3年"];
const SCHOOL_DEPARTMENTS = ["機械工学科", "電気工学科", "制御工学科", "土木環境工学科", "情報工学科"];
// 「先生」は、なりすましを防ぐため管理者だけが設定する（本人はマイページで選べない）
const TEACHER_GRADE = "先生";
const TEACHER_ONLY_DEPARTMENT = "共通教科・その他";
// 「管理者」はユーザーIDが admin のアカウントだけ（admin は新規登録できないので、ほかの人はなれない）
const ADMIN_GRADE = "管理者";

const LINE_ACCESS_TOKEN = PropertiesService.getScriptProperties().getProperty("LINE_ACCESS_TOKEN") || "";
const GEMINI_MODEL = PropertiesService.getScriptProperties().getProperty("GEMINI_MODEL") || "gemini-3.5-flash-lite";
const USAGE_LOG_HEADERS = ["記録日時", "日付", "匿名ユーザーキー", "機能", "操作", "結果", "処理時間(ms)", "エラー内容"]; // 利用ログの見出しを定義する
const DAILY_ANALYSIS_HEADERS = ["日付", "ユニーク利用者数", "イベント数", "成功数", "失敗数", "ログイン関連数", "募集関連数", "チャット関連数", "AI相談数", "顔認証関連数", "LINE関連数", "通報・ブロック関連数", "エラー数", "平均処理時間(ms)", "処理時間合計(ms)", "処理時間件数", "最終更新", "利用者キーJSON"]; // 日別分析の見出しを定義する

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return createRes("success", "VERIFIED_OK");
    }

    const rawData = e.postData.contents;
    let data;
    try {
      data = JSON.parse(rawData);
    } catch (parseError) {
      return createRes("error", "JSONの形式が正しくありません");
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetsByName = {};
    ss.getSheets().forEach(sheet => { sheetsByName[sheet.getName()] = sheet; });

    const sheetUser = sheetsByName["シート1"] || null;
    const sheetRecruit = sheetsByName["募集"] || null;
    const sheetChat = sheetsByName["チャット"] || null;
    const sheetChatCopy = sheetsByName["chat-copy"] || null;
    const sheetOnline = sheetsByName["オンライン状況"] || null;
    const sheetHiddenChat = sheetsByName["チャット非表示"] || null;
    const sheetBlock = sheetsByName["ブロック"] || null;
    const sheetReport = sheetsByName["通報"] || null;
    const sheetLineLink = sheetsByName["LINE連携"] || null;

    // LINEのWebhookは mode を持たない。mode 付きのリクエスト（学校行事の保存で events を送る場合など）をLINEと取り違えないようにする
    if (!data.mode && Array.isArray(data.events)) {
      return handleLineWebhook(e, ss, data.events);
    }

    const mode = data.mode;

    const publicModes = ["register", "verifyEmail", "resendVerificationCode", "login", "verify_face_1toN", "verify_face_for_user", "forgotPassword", "resetPassword", "submitContact"];
    const adminModes = ["adminGetOverview", "adminDeletePost", "adminBanUser", "adminResetPassword", "adminClearChatHistory", "getReports", "updateReportStatus", "getDailyAnalysis", "adminExtractSchoolEvents", "adminSaveSchoolEvents", "adminDeleteSchoolEvent", "adminSyncSchoolCalendar", "adminSchoolCalendarStatus", "adminDeleteSchoolEventsBySource", "adminGetContacts", "adminUpdateContactStatus", "adminSetTeacher", "adminViewConversation", "adminGetViewLogs", "adminGetAnnouncements", "adminPublishAnnouncement", "adminPublishTeacherAnnouncement", "adminPublishImageAnnouncement", "adminPublishTeacherImageAnnouncement", "adminPublishSelectedAnnouncement", "adminDeleteAnnouncement"];
    if (!publicModes.includes(mode) && !adminModes.includes(mode)) {
      const actorId = getRequestActorId(mode, data);
      const adminProfileRequest = mode === "getUserProfile" && isAdminRequest(data);
      if (!adminProfileRequest && (!actorId || !isAuthenticatedUserRequest(data, actorId, sheetUser))) {
        return createRes("error", "ログインの有効期限が切れました。もう一度ログインしてください");
      }
    }

    if (mode === "refreshAdminToken") {
      const userId = cleanCell(data.userId);
      if (userId !== ADMIN_USER_ID) return createRes("error", "管理者権限がありません。再ログインしてください");
      return createRes("success", { adminToken: createAdminSessionToken() });
    }

    if (mode === "heartbeat") {
      const userId = String(data.userId || "").trim();
      if (!userId) return createRes("error", "ユーザーが見つかりません");

      const onlineSheet = sheetOnline || getOrCreateSheet(ss, "オンライン状況", ["UserID", "最終アクセス"]);
      touchOnlineUser(onlineSheet, userId);
      return createRes("success", "HEARTBEAT_OK");
    }

    if (mode === "firebaseCustomToken") {
      const userId = cleanCell(data.userId);
      if (!userId || !userExists(sheetUser, userId)) return createRes("error", "ユーザーが見つかりません");
      const token = createFirebaseCustomToken(userId);
      if (!token) return createRes("error", "Firebase接続の設定がまだ完了していません");
      return createRes("success", { token: token, expiresIn: 3600 });
    }

    if (mode === "registerAndroidDevice") {
      const userId = cleanCell(data.userId);
      const fcmToken = cleanCell(data.fcmToken).slice(0, 4096);
      const platform = cleanCell(data.platform).slice(0, 32) || "android";
      if (!userId || !userExists(sheetUser, userId)) return createRes("error", "ユーザーが見つかりません");
      if (!fcmToken || fcmToken.length < 20) return createRes("error", "通知設定を確認できませんでした");

      const deviceSheet = getOrCreateSheet(ss, "Android通知", ["UserID", "FCMトークン", "プラットフォーム", "更新日時", "状態"]);
      upsertAndroidDeviceToken(deviceSheet, userId, fcmToken, platform);
      return createRes("success", "ANDROID_DEVICE_REGISTERED");
    }

    if (mode === "unregisterAndroidDevice") {
      const userId = cleanCell(data.userId);
      const fcmToken = cleanCell(data.fcmToken).slice(0, 4096);
      if (!userId || !fcmToken) return createRes("error", "通知設定を確認できませんでした");
      const deviceSheet = ss.getSheetByName("Android通知");
      if (deviceSheet && deviceSheet.getLastRow() > 1) revokeAndroidDeviceToken(deviceSheet, userId, fcmToken);
      return createRes("success", "ANDROID_DEVICE_UNREGISTERED");
    }

    if (mode === "getPushConfig") {
      return createRes("success", { vapidKey: cleanCell(PropertiesService.getScriptProperties().getProperty("WEB_PUSH_VAPID_KEY")) });
    }

    if (mode === "registerWebPush") {
      const userId = cleanCell(data.userId);
      const fcmToken = cleanCell(data.fcmToken).slice(0, 4096);
      const platform = cleanCell(data.platform).slice(0, 32) || "web";
      if (!userId || !userExists(sheetUser, userId)) return createRes("error", "ユーザーが見つかりません");
      if (!/^[A-Za-z0-9_:.-]{20,4096}$/.test(fcmToken)) return createRes("error", "通知設定を確認できませんでした");
      const deviceSheet = getOrCreateSheet(ss, WEB_PUSH_SHEET, ["UserID", "FCMトークン", "プラットフォーム", "更新日時", "状態"]);
      upsertAndroidDeviceToken(deviceSheet, userId, fcmToken, platform);
      return createRes("success", "WEB_PUSH_REGISTERED");
    }

    if (mode === "unregisterWebPush") {
      const userId = cleanCell(data.userId);
      const fcmToken = cleanCell(data.fcmToken).slice(0, 4096);
      if (!userId || !fcmToken) return createRes("error", "通知設定を確認できませんでした");
      const deviceSheet = ss.getSheetByName(WEB_PUSH_SHEET);
      if (deviceSheet && deviceSheet.getLastRow() > 1) revokeAndroidDeviceToken(deviceSheet, userId, fcmToken);
      return createRes("success", "WEB_PUSH_UNREGISTERED");
    }

    if (mode === "recordUsageLog") {
      const saved = saveUsageLog(ss, data);
      return createRes("success", saved);
    }

    if (mode === "recordUsageLogs") {
      const saved = saveUsageLogs(ss, data);
      return createRes("success", saved);
    }

    if (mode === "getDailyAnalysis") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      return createRes("success", getDailyAnalysisRows(ss, data.days));
    }

    if (mode === "createLineLinkCode") {
      const userId = cleanCell(data.userId);
      if (!userExists(sheetUser, userId)) return createRes("error", "ユーザーが見つかりません");
      if (!claimCooldown("line-link-code-" + userId, 20)) return createRes("error", "連携コードは20秒後に再発行できます");
      const linkSheet = sheetLineLink || getOrCreateSheet(ss, "LINE連携", ["UserID", "連携コード", "有効期限", "状態"]);
      const code = generateLineLinkCode(linkSheet);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
      if (linkSheet.getLastRow() > 1) {
        const linkRows = linkSheet.getRange(2, 1, linkSheet.getLastRow() - 1, 4).getValues();
        const staleRanges = [];
        for (let i = 0; i < linkRows.length; i++) {
          if (cleanCell(linkRows[i][0]) === userId && cleanCell(linkRows[i][3]) === "未使用") staleRanges.push(`D${i + 2}`);
        }
        if (staleRanges.length > 0) linkSheet.getRangeList(staleRanges).setValue("無効");
      }
      linkSheet.appendRow([userId, code, expiresAt, "未使用"]);
      return createRes("success", { code: code, expiresAt: expiresAt.getTime() });
    }

    if (mode === "unlinkLineAccount") {
      const userId = cleanCell(data.userId);
      if (!userExists(sheetUser, userId)) return createRes("error", "ユーザーが見つかりません");
      const userRows = sheetUser.getDataRange().getValues();
      const userRowIndex = userRows.findIndex((row, index) => index > 0 && cleanCell(row[0]) === userId);
      if (userRowIndex < 1) return createRes("error", "ユーザーが見つかりません");
      sheetUser.getRange(userRowIndex + 1, 12).setValue("");
      if (sheetLineLink && sheetLineLink.getLastRow() > 1) {
        const linkRows = sheetLineLink.getRange(2, 1, sheetLineLink.getLastRow() - 1, 4).getValues();
        const staleRanges = [];
        for (let i = 0; i < linkRows.length; i++) {
          if (cleanCell(linkRows[i][0]) === userId && cleanCell(linkRows[i][3]) === "未使用") staleRanges.push(`D${i + 2}`);
        }
        if (staleRanges.length > 0) sheetLineLink.getRangeList(staleRanges).setValue("無効");
      }
      return createRes("success", "LINE_UNLINKED");
    }

    if (mode === "getUserProfile") {
      const identifiers = [data.userId, data.email].map(value => String(value || "").trim()).filter(Boolean);
      if (identifiers.length === 0 || !sheetUser || sheetUser.getLastRow() <= 1) {
        return createRes("error", "ユーザーが見つかりません");
      }

      const rows = sheetUser.getDataRange().getValues();
      let userRow = null;
      for (const identifier of identifiers) {
        userRow = findUserRow(rows, identifier);
        if (userRow) break;
      }
      if (!userRow) return createRes("error", "ユーザーが見つかりません");

      const profileResult = {
        userId: cleanCell(userRow[0]),
        email: cleanCell(userRow[5]) || cleanCell(userRow[0]),
        name: cleanCell(userRow[2]),
        profileImage: cleanCell(userRow[4]),
        grade: displayGrade(userRow[0], userRow[13]),
        dept: cleanCell(userRow[14]),
        lineLinked: Boolean(cleanCell(userRow[11]))
      };
      if (isAdminRequest(data)) profileResult.sessionToken = createUserSessionToken(cleanCell(userRow[0]), cleanCell(userRow[12]));
      return createRes("success", profileResult);
    }

    if (mode === "getUserProfiles") {
      const userId = cleanCell(data.userId);
      const targetUserIds = Array.isArray(data.targetUserIds) ? data.targetUserIds.map(cleanCell).filter(Boolean).slice(0, 50) : [];
      if (!userId || targetUserIds.length === 0 || !sheetUser || sheetUser.getLastRow() <= 1) return createRes("success", []);
      const rows = sheetUser.getDataRange().getValues();
      const profiles = targetUserIds.map(targetId => {
        const row = findUserRow(rows, targetId);
        return { userId: targetId, name: getUserDisplayName(row, targetId), profileImage: getPublicProfileImage(row) };
      });
      return createRes("success", profiles);
    }

    if (mode === "aiStudyChat") {
      const userId = cleanCell(data.userId);
      const message = cleanCell(data.message);
      const requestId = cleanCell(data.requestId).slice(0, 100);
      if (!userId || !userExists(sheetUser, userId)) return createRes("error", "ログイン情報を確認できませんでした");
      if (!message || message.length > 1500) return createRes("error", "相談内容は1500文字以内で入力してください");
      if (!requestId) return createRes("error", "送信情報を確認できませんでした。ページを再読み込みしてください");
      // 状況（達成したいこと・困っていること）が空のまま送られてもAIは呼ばない（回数とトークンを無駄にしないため）
      const rawProfile = data.profile && typeof data.profile === "object" ? data.profile : {};
      if (!cleanCell(rawProfile.goal) || !cleanCell(rawProfile.challenge)) return createRes("error", "相談を始める前に「達成したいこと」と「困っていること」を入力してください");

      const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
      if (!apiKey) return createRes("error", "AI機能の設定がまだ完了していません。管理者にAPIキーの設定を確認してください");

      const aiSheet = getOrCreateSheet(ss, "AIログ", [
        "記録日時", "ResponseID", "UserID", "セッションID", "教科", "目標", "困っていること",
        "勉強可能時間", "好み", "相談内容", "AI回答", "評価", "評価コメント", "推薦タイプ", "モデル", "段階", "RequestID"
      ]);
      if (!aiSheet.getRange(1, 16).getValue()) aiSheet.getRange(1, 16).setValue("段階");
      if (!aiSheet.getRange(1, 17).getValue()) aiSheet.getRange(1, 17).setValue("RequestID");

      const savedRequest = findAiRequest(aiSheet, userId, requestId);
      if (savedRequest) return createRes("success", savedRequest);

      const cache = CacheService.getScriptCache();
      const requestKey = "ai-request-" + userId.slice(0, 64) + "-" + requestId;
      const requestState = cache.get(requestKey);
      if (requestState) {
        try {
          const state = JSON.parse(requestState);
          if (state.state === "done" && state.message) return createRes("success", state.message);
          if (state.state === "processing") return createRes("success", { pending: true });
        } catch (e) {
          cache.remove(requestKey);
        }
      }

      const rateKey = "ai-study-" + userId;
      if (cache.get(rateKey)) return createRes("error", "短時間に続けて送信できません。少し待ってから送信してください");
      const sessionId = cleanCell(data.sessionId).slice(0, 100);
      const inFlightKey = "ai-user-inflight-" + userId.slice(0, 64);
      const aiLock = LockService.getScriptLock();
      if (!aiLock.tryLock(5000)) return createRes("error", "AI相談が混み合っています。少し待ってからお試しください");
      let sessionUsage;
      try {
        if (cache.get(inFlightKey)) {
          if (cache.get(inFlightKey) === requestId) return createRes("success", { pending: true });
          return createRes("error", "前のAI相談を処理中です。回答が表示されるまでお待ちください");
        }
        const dailyUsage = getAiDailyUsage(aiSheet, userId);
        if (dailyUsage >= AI_DAILY_LIMIT) return createRes("error", "本日のAI相談回数の上限に達しました。明日また利用できます");
        sessionUsage = getAiSessionUsage(aiSheet, userId, sessionId);
        if (sessionUsage === 0 && dailyUsage > AI_DAILY_LIMIT - 2) return createRes("error", "本日の残り回数ではおすすめまで完了できないため、明日また利用してください");
        if (sessionUsage >= AI_SESSION_LIMIT) return createRes("error", "この相談は完了しています。新しい相談を始める場合は、明日また利用してください");
        cache.put(inFlightKey, requestId, 120);
        cache.put(requestKey, JSON.stringify({ state: "processing" }), 120);
        cache.put(rateKey, "1", 4);
      } finally {
        if (aiLock.hasLock()) aiLock.releaseLock();
      }

      try {
        const profile = normalizeAiStudyProfile(data.profile);
        const feedbackProfile = getAiFeedbackProfile(aiSheet, userId);
        const analysis = buildStudyRecommendationProfile(profile, message, feedbackProfile);
        const history = normalizeAiHistory(data.history);
        const stage = sessionUsage + 1;
        const answer = callGeminiStudyAdvisor(apiKey, profile, analysis, history, message, stage, feedbackProfile);
        if (!answer) return createRes("error", describeGeminiFailure());
        const responseId = Utilities.getUuid();
        aiSheet.appendRow([
          new Date(), responseId, userId, sessionId, safeSheetText(profile.subject, 50),
          safeSheetText(profile.goal, 300), safeSheetText(profile.challenge, 300), safeSheetText(profile.minutes, 30), safeSheetText(profile.preference, 100), safeSheetText(message, 2000),
          safeSheetText(answer, 20000, true), "", "", safeSheetText(analysis.label, 100), safeSheetText(lastGeminiModelUsed || GEMINI_MODEL, 100), stage, requestId
        ]);
        const responseMessage = {
          responseId: responseId,
          reply: answer,
          analysis: analysis,
          stage: stage,
          completed: stage >= 2,
          dailyRemaining: Math.max(0, AI_DAILY_LIMIT - getAiDailyUsage(aiSheet, userId))
        };
        cache.put(requestKey, JSON.stringify({ state: "done", message: responseMessage }), 120);
        return createRes("success", responseMessage);
      } catch (aiError) {
        console.error("AI相談の処理に失敗しました", aiError);
        return createRes("error", "AI相談の保存に失敗しました。少し待ってからもう一度お試しください");
      } finally {
        cache.remove(inFlightKey);
        if (cache.get(requestKey)) {
          try { if (JSON.parse(cache.get(requestKey)).state === "processing") cache.remove(requestKey); } catch (cacheError) { cache.remove(requestKey); }
        }
      }
    }

    if (mode === "aiStudyFeedback") {
      const userId = cleanCell(data.userId);
      const responseId = cleanCell(data.responseId);
      const rating = data.rating === "helpful" ? "helpful" : data.rating === "not_helpful" ? "not_helpful" : "";
      if (!userId || !responseId || !rating) return createRes("error", "評価内容が正しくありません");
      const reasonLabels = {
        helpful: "役に立った",
        too_difficult: "難しすぎる",
        too_easy: "簡単すぎる",
        not_matched: "自分の状況に合わない",
        another_method: "別の方法を試したい"
      };
      const reason = rating === "helpful" ? "helpful" : cleanCell(data.reason);
      if (!reasonLabels[reason]) return createRes("error", "評価理由を選択してください");

      const aiSheet = ss.getSheetByName("AIログ");
      if (!aiSheet || aiSheet.getLastRow() <= 1) return createRes("error", "評価対象が見つかりません");
      const rows = aiSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (cleanCell(rows[i][1]) === responseId && cleanCell(rows[i][2]) === userId) {
          aiSheet.getRange(i + 1, 12).setValue(rating);
          aiSheet.getRange(i + 1, 13).setValue(safeSheetText(reasonLabels[reason], 100));
          CacheService.getScriptCache().remove("ai-feedback-" + userId.slice(0, 100));
          return createRes("success", "FEEDBACK_SAVED");
        }
      }
      return createRes("error", "評価対象が見つかりません");
    }

    // ===== ホームのメモ（ユーザーごとに1つ。どの端末でも同じ内容） =====
    // 内容は「m:」を付けて保存する。「=」で始まる式や、日付・数字に自動変換されるのを防ぐため
    if (mode === "getMemo") {
      const userId = cleanCell(data.userId);
      const sheet = ss.getSheetByName(MEMO_SHEET);
      const rows = sheet && sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues() : [];
      const row = rows.find(r => cleanCell(r[0]) === userId);
      return createRes("success", { text: row ? String(row[1]).replace(/^m:/, "") : "", updatedAt: row ? new Date(row[2]).getTime() || 0 : 0 });
    }

    if (mode === "saveMemo") {
      const userId = cleanCell(data.userId);
      const text = maskUnsafeChars(data.text);
      if (text.length > MEMO_LIMIT) return createRes("error", "メモは" + MEMO_LIMIT + "文字以内にしてください");
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(WRITE_LOCK_WAIT_MS)) return createRes("error", "混み合っています。少し待ってからお試しください");
      try {
        SpreadsheetApp.flush();
        const sheet = getOrCreateSheet(ss, MEMO_SHEET, ["UserID", "内容", "更新日時"]);
        const last = sheet.getLastRow();
        const ids = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getValues() : [];
        const index = ids.findIndex(r => cleanCell(r[0]) === userId);
        const now = new Date();
        sheet.getRange(index >= 0 ? index + 2 : last + 1, 1, 1, 3).setValues([[safeSheetText(userId, 64), "m:" + text, now]]);
        SpreadsheetApp.flush();
        return createRes("success", { text: text, updatedAt: now.getTime() });
      } finally {
        lock.releaseLock();
      }
    }

    // ===== JM計算の資格（ユーザーごとにサーバーへ保存） =====
    if (mode === "getJmEntries") {
      const userId = cleanCell(data.userId);
      const sheet = ss.getSheetByName("JM計算");
      if (!sheet || sheet.getLastRow() <= 1) return createRes("success", { entries: null });
      const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
      const row = rows.find(r => cleanCell(r[0]) === userId);
      if (!row) return createRes("success", { entries: null });
      let entries = [];
      try { entries = sanitizeJmEntries(JSON.parse(String(row[1] || "[]"))) || []; } catch (e) { entries = []; }
      return createRes("success", { entries: entries, updatedAt: row[2] instanceof Date ? row[2].getTime() : 0 });
    }

    if (mode === "saveJmEntries") {
      const userId = cleanCell(data.userId);
      const entries = sanitizeJmEntries(data.entries);
      if (!entries) return createRes("error", "資格のデータが正しくありません");
      const json = JSON.stringify(entries);
      if (json.length > 40000) return createRes("error", "登録できる資格の数を超えています");
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return createRes("error", "混み合っています。少し待ってからお試しください");
      try {
        const sheet = getOrCreateSheet(ss, "JM計算", ["UserID", "資格データ", "更新日時"]);
        const now = new Date();
        const last = sheet.getLastRow();
        const ids = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getValues() : [];
        const index = ids.findIndex(r => cleanCell(r[0]) === userId);
        if (index >= 0) sheet.getRange(index + 2, 2, 1, 2).setValues([[json, now]]);
        else sheet.getRange(last + 1, 1, 1, 3).setValues([[safeSheetText(userId, 64), json, now]]);
        return createRes("success", { saved: entries.length, updatedAt: now.getTime() });
      } finally {
        lock.releaseLock();
      }
    }

    // ===== 学校行事 =====
    if (mode === "adminSyncSchoolCalendar") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const result = syncSchoolEventsFromCalendar();
      if (result.error) return createRes("error", result.error);
      return createRes("success", result);
    }

    if (mode === "adminSchoolCalendarStatus") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      return createRes("success", getSchoolCalendarStatus());
    }

    if (mode === "adminDeleteSchoolEventsBySource") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const source = cleanCell(data.source) === SCHOOL_CALENDAR_SOURCE ? SCHOOL_CALENDAR_SOURCE : ADMIN_USER_ID;
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return createRes("error", "混み合っています。少し待ってからお試しください");
      try {
        const removed = rewriteSchoolEventRows(row => cleanCell(row[7]) !== source, []);
        return createRes("success", { removed: removed });
      } finally {
        lock.releaseLock();
      }
    }

    if (mode === "getSchoolEvents") {
      const from = normalizeSchoolEventDate(data.from);
      const to = normalizeSchoolEventDate(data.to);
      const events = readSchoolEvents(ss).filter(event => {
        const end = event.endDate || event.date;
        if (from && end < from) return false;
        if (to && event.date > to) return false;
        return true;
      });
      return createRes("success", events);
    }

    if (mode === "adminExtractSchoolEvents") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
      if (!apiKey) return createRes("error", "AI機能の設定がまだ完了していません。GEMINI_API_KEYを確認してください");
      const mimeType = cleanCell(data.mimeType).toLowerCase();
      if (SCHOOL_EVENT_FILE_TYPES.indexOf(mimeType) < 0) return createRes("error", "PDF・JPEG・PNG・WebP・HEICのファイルを選んでください");
      const fileBase64 = String(data.fileBase64 || "").replace(/^data:[^,]*,/, "").replace(/\s/g, "");
      if (!fileBase64 || !/^[A-Za-z0-9+/]+=*$/.test(fileBase64)) return createRes("error", "ファイルを読み込めませんでした");
      if (fileBase64.length * 3 / 4 > SCHOOL_EVENT_FILE_MAX_BYTES) return createRes("error", "ファイルが大きすぎます（15MBまで）");
      if (!claimCooldown("school-event-extract", 10)) return createRes("error", "読み取り中です。少し待ってからもう一度お試しください");
      const startYear = Number(data.startYear) || inferSchoolYearStart();
      const result = extractSchoolEventsWithGemini(apiKey, mimeType, fileBase64, startYear);
      if (result.error) return createRes("error", result.error);
      return createRes("success", { events: result.events, model: GEMINI_MODEL });
    }

    if (mode === "adminSaveSchoolEvents") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      if (!Array.isArray(data.events) || data.events.length > 600) return createRes("error", "保存する行事が正しくありません（600件まで）");
      const events = data.events.map(sanitizeSchoolEvent).filter(Boolean);
      if (events.length !== data.events.length) return createRes("error", "日付か行事名が正しくない行があります。確認してから保存してください");
      const replaceFrom = normalizeSchoolEventDate(data.replaceFrom);
      const replaceTo = normalizeSchoolEventDate(data.replaceTo);
      if ((replaceFrom || replaceTo) && (!replaceFrom || !replaceTo || replaceFrom > replaceTo)) return createRes("error", "置き換える期間が正しくありません");

      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return createRes("error", "混み合っています。少し待ってからお試しください");
      try {
        const sheet = getSchoolEventSheet(ss);
        let removed = 0;
        if (replaceFrom && replaceTo && sheet.getLastRow() > 1) {
          const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, SCHOOL_EVENT_HEADERS.length).getValues();
          for (let i = rows.length - 1; i >= 0; i--) {
            const date = normalizeSchoolEventDate(rows[i][1]);
            // Googleカレンダーから取り込んだ行事は、自動取り込みで管理するので置き換えの対象にしない
            if (cleanCell(rows[i][7]) === SCHOOL_CALENDAR_SOURCE) continue;
            if (date && date >= replaceFrom && date <= replaceTo) {
              sheet.deleteRow(i + 2);
              removed++;
            }
          }
        }
        if (events.length) {
          const now = new Date();
          const values = events.map(event => [Utilities.getUuid(), event.date, event.endDate, safeSheetText(event.title, 100), event.type, safeSheetText(event.note, 200), now, ADMIN_USER_ID]);
          const start = sheet.getLastRow() + 1;
          sheet.getRange(start, 1, values.length, values[0].length).setValues(values);
        }
        CacheService.getScriptCache().remove(SCHOOL_EVENT_CACHE_KEY);
        return createRes("success", { saved: events.length, removed: removed });
      } finally {
        lock.releaseLock();
      }
    }

    if (mode === "adminDeleteSchoolEvent") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const eventId = cleanCell(data.eventId);
      if (!eventId) return createRes("error", "削除する行事を確認できませんでした");
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return createRes("error", "混み合っています。少し待ってからお試しください");
      try {
        const sheet = getSchoolEventSheet(ss);
        if (sheet.getLastRow() <= 1) return createRes("error", "行事が見つかりません");
        const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
        const index = ids.findIndex(row => cleanCell(row[0]) === eventId);
        if (index < 0) return createRes("error", "行事が見つかりません");
        sheet.deleteRow(index + 2);
        CacheService.getScriptCache().remove(SCHOOL_EVENT_CACHE_KEY);
        return createRes("success", "削除しました");
      } finally {
        lock.releaseLock();
      }
    }

    if (mode === "adminGetOverview") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");

      const userRows = sheetUser && sheetUser.getLastRow() > 1 ? sheetUser.getDataRange().getValues() : [];
      let users = [];
      for (let i = 1; i < userRows.length; i++) {
        users.push({
          userId: userRows[i][0],
          name: userRows[i][2] || "未設定",
          email: userRows[i][5] || "",
          isVerified: userRows[i][6] === true,
          isBanned: isBannedUserRow(userRows[i]),
          verificationPending: userRows[i][6] !== true && !isBannedUserRow(userRows[i]),
          grade: displayGrade(userRows[i][0], userRows[i][13]),
          dept: cleanCell(userRows[i][14])
        });
      }

      const recruitRows = sheetRecruit && sheetRecruit.getLastRow() > 1 ? sheetRecruit.getDataRange().getValues() : [];
      let posts = [];
      const overviewNow = Date.now();
      for (let j = 1; j < recruitRows.length; j++) {
        // 表示時間が終わった募集はシートに残るが、管理画面には出さない
        const postedAt = new Date(recruitRows[j][4]).getTime();
        if (Number.isNaN(postedAt) || overviewNow >= postedAt + normalizeRecruitmentDuration(recruitRows[j][7]) * 60 * 1000) continue;
        const author = currentRecruitAuthor(findUserRow(userRows, recruitRows[j][5]), recruitRows[j]);
        posts.push({
          rowIndex: j + 1,
          name: author.name,
          grade: author.grade,
          dept: author.dept,
          content: recruitRows[j][3],
          time: recruitRows[j][4],
          email: recruitRows[j][5],
          tags: recruitRows[j][6] || ""
        });
      }

      const onlineUserIds = getOnlineUserIds(sheetOnline).filter(userId => userId !== ADMIN_USER_ID);

      return createRes("success", {
        users: users,
        posts: posts,
        onlineCount: onlineUserIds.length
      });
    }

    if (mode === "getAnnouncements") {
      const userId = cleanCell(data.userId);
      const readUpTo = getAnnouncementReadTime(ss, userId);
      // 先生向けは、保存されている区分が「先生」の人にだけ返す（画面の指定は使わない）
      const userRows = sheetUser && sheetUser.getLastRow() > 1 ? sheetUser.getDataRange().getValues() : [];
      const userRow = userRows.find((row, index) => index > 0 && cleanCell(row[0]) === userId);
      const isTeacher = Boolean(userRow) && displayGrade(userId, userRow[13]) === TEACHER_GRADE;
      return createRes("success", readAnnouncements(ss)
        .filter(item => item.audience !== ANNOUNCEMENT_TEACHERS || isTeacher)
        // 指定したユーザー向けは、宛先の本人にだけ返す。ほかの宛先は知らせない
        .filter(item => item.audience !== ANNOUNCEMENT_SELECTED || item.recipients.includes(userId))
        .slice(0, ANNOUNCEMENT_LIST_LIMIT)
        .map(item => ({ id: item.id, time: item.time, title: item.title, body: item.body, audience: item.audience, images: item.images, unread: item.time > readUpTo })));
    }

    if (mode === "markAnnouncementsRead") {
      const userId = cleanCell(data.userId);
      // 未来の時刻を指定して、これから配信する分まで既読にできないようにする
      const upTo = Math.min(Number(data.upTo) || 0, Date.now());
      if (!userId || upTo <= 0) return createRes("error", "お知らせを確認できませんでした");
      if (!saveAnnouncementReadTime(ss, userId, upTo)) return createRes("error", "混み合っています。少し待ってからお試しください");
      return createRes("success", "ANNOUNCEMENTS_READ");
    }

    if (mode === "adminGetAnnouncements") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      return createRes("success", readAnnouncements(ss).slice(0, 30));
    }

    // 画像つきは別の操作名にする（古い GAS が画像を落としたまま配信してしまわないように）
    if (["adminPublishAnnouncement", "adminPublishTeacherAnnouncement", "adminPublishImageAnnouncement", "adminPublishTeacherImageAnnouncement", "adminPublishSelectedAnnouncement"].includes(mode)) {
      const selected = mode === "adminPublishSelectedAnnouncement";
      const audience = selected ? ANNOUNCEMENT_SELECTED : (mode.indexOf("Teacher") >= 0 ? ANNOUNCEMENT_TEACHERS : "全員");
      const withImages = mode.indexOf("Image") >= 0 || (selected && Array.isArray(data.images) && data.images.length > 0);
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const title = cleanCell(data.title).replace(/\s+/g, " ");
      const body = cleanCell(data.body).replace(/\r\n?/g, "\n");
      if (!title || title.length > 60) return createRes("error", "タイトルは1〜60文字で入力してください");
      if (!body || body.length > 1000) return createRes("error", "本文は1〜1000文字で入力してください");
      let recipients = [];
      if (selected) {
        const requested = Array.from(new Set((Array.isArray(data.recipients) ? data.recipients : []).map(cleanCell).filter(Boolean)));
        if (!requested.length || requested.length > ANNOUNCEMENT_RECIPIENT_LIMIT) return createRes("error", "宛先は1〜" + ANNOUNCEMENT_RECIPIENT_LIMIT + "人で選んでください");
        const userRows = sheetUser && sheetUser.getLastRow() > 1 ? sheetUser.getDataRange().getValues().slice(1) : [];
        const active = new Set(userRows.filter(row => row[6] === true).map(row => cleanCell(row[0])));
        // 一人でも確認できなければ配信しない（意図しない相手への配信や、届け漏れを防ぐ）
        if (requested.some(id => !active.has(id))) return createRes("error", "利用できないユーザーが宛先に含まれています。データを更新して選び直してください");
        recipients = requested;
      }
      const duplicateKey = "announcement-" + base64UrlEncode(Utilities.computeHmacSha256Signature(base64UrlEncode(audience + "\n" + recipients.join(",") + "\n" + title + "\n" + body), getUserTokenSecret()));
      if (!claimCooldown(duplicateKey, 60)) return createRes("error", "同じお知らせを配信したばかりです。一覧を確認してください");
      const imageInput = withImages && Array.isArray(data.images) ? data.images : [];
      let imageUrls = [];
      try {
        if (withImages && (!imageInput.length || imageInput.length > ANNOUNCEMENT_IMAGE_LIMIT)) throw new Error("画像は1〜" + ANNOUNCEMENT_IMAGE_LIMIT + "枚にしてください");
        imageUrls = saveAnnouncementImages(imageInput);
        const announcementSheet = getOrCreateSheet(ss, ANNOUNCEMENT_SHEET, ANNOUNCEMENT_HEADERS);
        if (!announcementSheet.getRange(1, 6).getValue()) announcementSheet.getRange(1, 6).setValue("対象");
        if (!announcementSheet.getRange(1, 7).getValue()) announcementSheet.getRange(1, 7).setValue("画像JSON");
        if (!announcementSheet.getRange(1, 8).getValue()) announcementSheet.getRange(1, 8).setValue("宛先JSON");
        announcementSheet.appendRow([Utilities.getUuid(), new Date(), safeSheetText(title, 60), safeSheetText(body, 1000), "公開", audience, JSON.stringify(imageUrls), selected ? JSON.stringify(recipients) : ""]);
      } catch (error) {
        console.error("お知らせの配信に失敗しました", error);
        deleteChatAttachmentUrls(imageUrls);
        CacheService.getScriptCache().remove(duplicateKey.slice(0, 240)); // すぐにやり直せるようにする
        return createRes("error", String(error && error.message ? error.message : error).replace(/\s+/g, " ").slice(0, 200));
      }
      return createRes("success", "ANNOUNCEMENT_PUBLISHED");
    }

    if (mode === "adminDeleteAnnouncement") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const announcementId = cleanCell(data.announcementId);
      const sheet = ss.getSheetByName(ANNOUNCEMENT_SHEET);
      if (!announcementId || !sheet || sheet.getLastRow() <= 1) return createRes("error", "お知らせが見つかりません");
      const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
      const index = ids.findIndex(row => cleanCell(row[0]) === announcementId);
      if (index < 0) return createRes("error", "お知らせが見つかりません");
      sheet.getRange(index + 2, 5).setValue("取り下げ");
      // 取り下げたお知らせの画像は、URL を知っていても見られないように削除する
      const imageCell = sheet.getRange(index + 2, 7);
      const imageUrls = parseAttachmentCell(imageCell.getValue());
      if (imageUrls.length && deleteChatAttachmentUrls(imageUrls) === imageUrls.length) imageCell.setValue("");
      return createRes("success", "ANNOUNCEMENT_REMOVED");
    }

    // 管理者による会話の閲覧。読むだけで、既読を付けるなどの変更はしない
    if (mode === "adminViewConversation") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const userA = cleanCell(data.userA).slice(0, 64);
      const userB = cleanCell(data.userB).slice(0, 64);
      const reason = cleanCell(data.reason);
      if (!userA || !userB || userA === userB) return createRes("error", "確認する2人のユーザーを選んでください");
      if (reason.length < 5 || reason.length > 300) return createRes("error", "閲覧の理由を5文字以上300文字以内で入力してください");

      // 先に記録する。記録できないときは内容を返さない
      let logSheet;
      let logRow = 0;
      const logLock = LockService.getScriptLock();
      if (!logLock.tryLock(10000)) return createRes("error", "混み合っています。少し待ってからもう一度お試しください");
      try {
        logSheet = getOrCreateSheet(ss, VIEW_LOG_SHEET, VIEW_LOG_HEADERS);
        logSheet.appendRow([new Date(), safeSheetText(userA, 64), safeSheetText(userB, 64), safeSheetText(reason, 300), "取得中"]);
        logRow = logSheet.getLastRow();
      } catch (error) {
        console.error("会話の閲覧を記録できませんでした", error);
        return createRes("error", "閲覧の記録を保存できないため、表示を中止しました");
      } finally {
        if (logLock.hasLock()) logLock.releaseLock();
      }

      const conversation = readConversationForAdmin(ss, userA, userB);
      try {
        logSheet.getRange(logRow, 5).setValue(conversation.messages.length);
      } catch (error) {
        console.error("閲覧した件数を記録できませんでした", error);
      }
      return createRes("success", conversation);
    }

    if (mode === "adminGetViewLogs") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const logSheet = ss.getSheetByName(VIEW_LOG_SHEET);
      if (!logSheet || logSheet.getLastRow() <= 1) return createRes("success", []);
      const logs = logSheet.getRange(2, 1, logSheet.getLastRow() - 1, VIEW_LOG_HEADERS.length).getValues()
        .slice(-30).reverse()
        .map(row => ({ viewedAt: new Date(row[0]).getTime(), userA: cleanCell(row[1]), userB: cleanCell(row[2]), reason: cleanCell(row[3]), count: cleanCell(row[4]) }));
      return createRes("success", logs);
    }

    if (mode === "adminSetTeacher") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const targetUserId = cleanCell(data.targetUserId);
      const makeTeacher = data.isTeacher === true;
      if (!targetUserId || targetUserId === ADMIN_USER_ID) return createRes("error", "対象ユーザーを確認してください");
      if (!sheetUser || sheetUser.getLastRow() <= 1) return createRes("error", "対象ユーザーが見つかりません");
      ensureUserSchoolColumns(sheetUser);
      const userRows = sheetUser.getDataRange().getValues();
      const index = userRows.findIndex((row, i) => i > 0 && cleanCell(row[0]) === targetUserId);
      if (index < 1) return createRes("error", "対象ユーザーが見つかりません");
      if (makeTeacher && userRows[index][6] !== true) return createRes("error", "メール認証が済んでいて、凍結されていないユーザーだけを先生にできます");

      sheetUser.getRange(index + 1, 14).setValue(makeTeacher ? TEACHER_GRADE : "");
      if (!makeTeacher && cleanCell(userRows[index][14]) === TEACHER_ONLY_DEPARTMENT) sheetUser.getRange(index + 1, 15).setValue("");

      // 解除したあとに「先生」の表示が残らないよう、公開中の募集は削除する
      if (!makeTeacher && sheetRecruit && sheetRecruit.getLastRow() > 1) {
        removeRecruitRows(sheetRecruit, row => cleanCell(row[5]) === targetUserId && cleanCell(row[1]) === TEACHER_GRADE);
      }
      return createRes("success", makeTeacher ? "TEACHER_SET" : "TEACHER_REMOVED");
    }

    if (mode === "adminDeletePost") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      if (!sheetRecruit) return createRes("error", "シートが見つかりません");

      const targetEmail = data.targetEmail;
      const removed = removeRecruitRows(sheetRecruit, row => row[5] === targetEmail, 1);
      if (removed === null) return createRes("error", "混み合っています。少し待ってからお試しください");
      return removed ? createRes("success", "POST_DELETED") : createRes("error", "対象の投稿が見つかりませんでした");
    }

    if (mode === "adminBanUser") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      if (!sheetUser) return createRes("error", "シートが見つかりません");

      const targetUserId = data.targetUserId;
      if (cleanCell(targetUserId) === ADMIN_USER_ID) return createRes("error", "管理者アカウントは凍結できません");
      const userRows = sheetUser.getDataRange().getValues();
      let targetEmail = "";
      let newStatus = false;
      let targetFound = false;

      for (let u = userRows.length - 1; u >= 1; u--) {
        if (userRows[u][0] === targetUserId) {
          targetEmail = userRows[u][5];
          targetFound = true;
          // 凍結中なら解除（true）、それ以外なら凍結。凍結は false ではなく "BANNED" と書き、
          // メール認証待ち（false）と区別できるようにする
          newStatus = isBannedUserRow(userRows[u]);

          ensureUserSessionColumn(sheetUser);
          sheetUser.getRange(u + 1, 7).setValue(newStatus ? true : USER_BANNED_MARK);
          sheetUser.getRange(u + 1, 13).setValue(Utilities.getUuid());
          break;
        }
      }

      if (!targetFound) return createRes("error", "対象ユーザーが見つかりません");
      const revokedKey = "revoked-user-" + cleanCell(targetUserId);
      if (newStatus) CacheService.getScriptCache().remove(revokedKey);
      else CacheService.getScriptCache().put(revokedKey, "1", Math.floor(USER_SESSION_DURATION_MS / 1000));

      if (!newStatus && targetEmail && sheetRecruit && sheetRecruit.getLastRow() > 1) {
        removeRecruitRows(sheetRecruit, row => row[5] === targetEmail);
      }

      return createRes("success", newStatus ? "USER_UNBANNED" : "USER_BANNED");
    }

    if (mode === "adminResetPassword") {
      // 管理者がパスワードを仮パスワードに再設定する。パスワード自体はこれまでどおりハッシュで保存し、
      // 仮パスワードはこのレスポンスで一度だけ管理者に返す（シートやログには残さない）。
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      if (!sheetUser || sheetUser.getLastRow() <= 1) return createRes("error", "対象ユーザーが見つかりません");
      const targetUserId = cleanCell(data.targetUserId);
      if (!targetUserId) return createRes("error", "対象ユーザーが指定されていません");
      if (targetUserId === ADMIN_USER_ID) return createRes("error", "管理者アカウントのパスワードはここでは再設定できません");

      const resetLock = LockService.getScriptLock();
      if (!resetLock.tryLock(5000)) return createRes("error", "処理が混み合っています。少し待ってからもう一度お試しください");
      try {
        const userRows = sheetUser.getDataRange().getValues();
        let targetRowIndex = -1;
        for (let u = 1; u < userRows.length; u++) {
          if (cleanCell(userRows[u][0]) === targetUserId) {
            targetRowIndex = u + 1;
            break;
          }
        }
        if (targetRowIndex === -1) return createRes("error", "対象ユーザーが見つかりません");

        const temporaryPassword = generateTemporaryPassword();
        ensureUserSessionColumn(sheetUser);
        sheetUser.getRange(targetRowIndex, 2).setValue(hashPassword(temporaryPassword));
        sheetUser.getRange(targetRowIndex, 10).setValue("");
        sheetUser.getRange(targetRowIndex, 11).setValue("");
        // ほかの端末でログイン中のセッションは無効にする
        sheetUser.getRange(targetRowIndex, 13).setValue(Utilities.getUuid());
        clearAttemptFailures("login-attempt-" + targetUserId);

        return createRes("success", { userId: targetUserId, temporaryPassword });
      } finally {
        if (resetLock.hasLock()) resetLock.releaseLock();
      }
    }

    if (mode === "adminClearChatHistory") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");

      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return createRes("error", "別の管理処理が実行中です。少し待ってからもう一度お試しください");

      try {
        clearFirebaseChatData();
        const chatRows = clearChatDataRows(sheetChat);
        const hiddenChatRows = clearChatDataRows(sheetHiddenChat);
        return createRes("success", {
          code: "CHAT_HISTORY_CLEARED",
          chatRows: chatRows,
          hiddenChatRows: hiddenChatRows,
          archivePreserved: Boolean(sheetChatCopy)
        });
      } catch (clearError) {
        console.error("チャット履歴一括消去失敗", clearError);
        return createRes("error", "チャット履歴を消去できませんでした。データは一部だけ消去されていない可能性があります");
      } finally {
        if (lock.hasLock()) lock.releaseLock();
      }
    }

    if (mode === "register") {
      if (!sheetUser) return createRes("error", "シートが存在しません");
      if (!data.userId || !data.email || !data.password) {
        return createRes("error", "必要な項目が入力されていません");
      }
      const registerUserId = cleanCell(data.userId);
      const registerEmail = cleanCell(data.email).toLowerCase();
      if (!isSafeIdentifier(registerUserId)) return createRes("error", "ユーザーIDに使用できない文字が含まれています");
      if (!isAllowedNewUserId(registerUserId)) return createRes("error", USER_ID_RULE_MESSAGE);
      if (registerUserId.toLowerCase() === ADMIN_USER_ID) return createRes("error", "このユーザーIDは使用できません");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerEmail)) return createRes("error", "メールアドレスの形式を確認してください");
      const passwordError = validatePasswordPolicy(data.password);
      if (passwordError) return createRes("error", passwordError);
      if (String(data.userId).length > 64 || String(data.email).length > 254 || String(data.name || "").length > 50) {
        return createRes("error", "ユーザー情報の文字数が上限を超えています");
      }
      if (data.faceFeatures && !isValidFaceFeatures(data.faceFeatures)) {
        return createRes("error", "顔情報の形式が正しくないか、データが大きすぎます");
      }
      if (isReservedDisplayName(registerUserId, data.name)) return createRes("error", RESERVED_NAME_MESSAGE);
      if (data.termsAgreed !== true) return createRes("error", "利用規約とプライバシーポリシーへの同意が必要です。画面を読み込み直してください");
      if (!claimCooldown("register-mail-" + normalizeUserId(registerUserId), 60)) return createRes("error", "認証メールは1分後に再送できます");

      const rows = sheetUser.getLastRow() > 0 ? sheetUser.getDataRange().getValues() : [];
      let existingRowIndex = -1;
      for (let i = 1; i < rows.length; i++) {
        const savedUserId = cleanCell(rows[i][0]);
        if (savedUserId === registerUserId) {
          existingRowIndex = i + 1;
        } else if (savedUserId && normalizeUserId(savedUserId) === normalizeUserId(registerUserId)) {
          // 大文字小文字だけが違うIDは、別人として登録させない
          return createRes("error", "このユーザーIDは既に使われています。大文字と小文字の違いは区別されません");
        }
        if (cleanCell(rows[i][5]).toLowerCase() === registerEmail && savedUserId !== registerUserId) return createRes("error", "このメールアドレスは既に使用されています");
      }

      if (existingRowIndex === -1 && (isRetiredUserId(ss, registerUserId) || hasPastUserData(ss, registerUserId))) return createRes("error", UNAVAILABLE_ID_MESSAGE);
      if (existingRowIndex !== -1 && isBannedUserRow(rows[existingRowIndex - 1])) return createRes("error", "このユーザーIDは使用できません");
      if (existingRowIndex !== -1 && rows[existingRowIndex - 1][6] === true) {
        return createRes("error", "このユーザーIDは既に登録されています");
      }
      // 仮登録（メール未認証）の行は、認証コードの期限（10分）が切れていれば、別のメールアドレスで登録し直せる。
      // メールアドレスを打ち間違えたまま仮登録した人が、同じユーザIDで登録できなくなるのを防ぐため
      if (existingRowIndex !== -1 && cleanCell(rows[existingRowIndex - 1][5]).toLowerCase() !== registerEmail && !isExpiredPendingUserRow(rows[existingRowIndex - 1])) return createRes("error", "このユーザーIDは既に仮登録されています。10分ほど待ってから、もう一度登録してください");

      const code = generateVerificationCode();
      const expiry = new Date().getTime() + (10 * 60 * 1000);

      const rowData = [
        registerUserId,
        hashPassword(data.password),
        safeSheetText(data.name || "ユーザー", 50),
        data.faceFeatures || "",
        "",
        registerEmail,
        false,
        code,
        expiry,
        "",
        "",
        "",
        Utilities.getUuid(),
        "",
        "",
        TERMS_VERSION + "版に同意（" + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm") + "）"
      ];

      const registerLock = LockService.getScriptLock();
      if (!registerLock.tryLock(5000)) return createRes("error", "登録処理が混み合っています。少し待ってからもう一度お試しください");
      try {
        ensureUserSchoolColumns(sheetUser);
        const latestRows = sheetUser.getLastRow() > 0 ? sheetUser.getDataRange().getValues() : [];
        let latestExistingRowIndex = -1;
        for (let i = 1; i < latestRows.length; i++) {
          const savedUserId = cleanCell(latestRows[i][0]);
          const savedEmail = cleanCell(latestRows[i][5]).toLowerCase();
          if (savedEmail && savedEmail === registerEmail.toLowerCase() && savedUserId !== registerUserId) {
            return createRes("error", "このメールアドレスは既に登録されています");
          }
          if (savedUserId === registerUserId) {
            latestExistingRowIndex = i + 1;
          } else if (savedUserId && normalizeUserId(savedUserId) === normalizeUserId(registerUserId)) {
            return createRes("error", "このユーザーIDは既に使われています。大文字と小文字の違いは区別されません");
          }
        }
        // 確認している間にアカウントが削除された場合にも備えて、保存の直前にもう一度確かめる
        if (latestExistingRowIndex === -1 && isRetiredUserId(ss, registerUserId)) return createRes("error", UNAVAILABLE_ID_MESSAGE);
        if (latestExistingRowIndex !== -1 && isBannedUserRow(latestRows[latestExistingRowIndex - 1])) return createRes("error", "このユーザーIDは使用できません");
        if (latestExistingRowIndex !== -1 && latestRows[latestExistingRowIndex - 1][6] === true) {
          return createRes("error", "このユーザーIDは既に登録されています");
        }
        if (latestExistingRowIndex !== -1 && cleanCell(latestRows[latestExistingRowIndex - 1][5]).toLowerCase() !== registerEmail && !isExpiredPendingUserRow(latestRows[latestExistingRowIndex - 1])) return createRes("error", "このユーザーIDは既に仮登録されています。10分ほど待ってから、もう一度登録してください");
        if (latestExistingRowIndex !== -1) {
          sheetUser.getRange(latestExistingRowIndex, 1, 1, rowData.length).setValues([rowData]);
        } else {
          sheetUser.appendRow(rowData);
        }
      } finally {
        if (registerLock.hasLock()) registerLock.releaseLock();
      }

      sendVerificationCodeMail(registerEmail, registerUserId, code);

      return createRes("success", "CODE_SENT");
    }

    if (mode === "verifyEmail") {
      const userId = data.userId;
      const code = data.code;
      const verifyAttemptKey = "verify-attempt-" + cleanCell(userId);
      const verifyAttempts = Number(CacheService.getScriptCache().get(verifyAttemptKey) || 0);
      if (verifyAttempts >= 5) return createRes("error", "認証コードの入力回数が上限に達しました。10分後にもう一度お試しください");

      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("error", "ユーザーが見つかりません");
      const rows = sheetUser.getDataRange().getValues();

      let userRowIndex = -1;
      for (let i = 0; i < rows.length; i++) {
        if (rows[i][0] === userId) {
          userRowIndex = i + 1;
          break;
        }
      }
      if (userRowIndex === -1) return createRes("error", "ユーザーが見つかりません");

      const row = rows[userRowIndex - 1];

      if (row[6] === true) {
        return createRes("success", "ALREADY_VERIFIED");
      }

      const savedCode = row[7];
      const savedExpiry = row[8];

      if (!savedCode || savedCode.toString() !== code.toString()) {
        CacheService.getScriptCache().put(verifyAttemptKey, String(verifyAttempts + 1), 600);
        return createRes("error", "認証コードが間違っています");
      }
      if (!savedExpiry || new Date().getTime() > savedExpiry) {
        return createRes("error", "認証コードの有効期限が切れています。");
      }

      sheetUser.getRange(userRowIndex, 7).setValue(true);
      sheetUser.getRange(userRowIndex, 8).setValue("");
      sheetUser.getRange(userRowIndex, 9).setValue("");
      CacheService.getScriptCache().remove(verifyAttemptKey);

      return createRes("success", "VERIFIED");
    }

    if (mode === "resendVerificationCode") {
      const userId = data.userId;
      if (!claimCooldown("resend-code-" + cleanCell(userId), 60)) return createRes("error", "認証コードは1分後に再送できます");
      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("error", "ユーザーが見つかりません");
      const rows = sheetUser.getDataRange().getValues();

      let userRowIndex = -1;
      for (let i = 0; i < rows.length; i++) {
        if (rows[i][0] === userId) {
          userRowIndex = i + 1;
          break;
        }
      }
      if (userRowIndex === -1) return createRes("error", "ユーザーが見つかりません");

      const row = rows[userRowIndex - 1];

      if (row[6] === true) return createRes("success", "ALREADY_VERIFIED");

      const email = row[5];
      const code = generateVerificationCode();
      const expiry = new Date().getTime() + (10 * 60 * 1000);

      sheetUser.getRange(userRowIndex, 8).setValue(code);
      sheetUser.getRange(userRowIndex, 9).setValue(expiry);

      sendVerificationCodeMail(email, cleanCell(row[0]), code);

      return createRes("success", "CODE_RESENT");
    }

    if (mode === "login") {
      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("error", "ユーザーが見つかりません");
      const loginUserId = cleanCell(data.email).slice(0, 64);
      const loginAttemptKey = "login-attempt-" + normalizeUserId(loginUserId);
      const loginAttempts = getAttemptCount(loginAttemptKey);
      if (loginAttempts >= 10) return createRes("error", "ログイン試行回数が上限に達しました。10分後にもう一度お試しください");
      const rows = sheetUser.getDataRange().getValues();
      // 大文字小文字が違っても同じ人として扱う。見つかった行の値（user[0]）をそのまま使うので、
      // チャットや募集など既存データの持ち主は変わらない
      const userIndex = findUserRowIndex(rows, loginUserId);
      const user = userIndex >= 0 ? rows[userIndex] : null;

      if (!user) {
        recordAttemptFailure(loginAttemptKey, loginAttempts, 600);
        return createRes("error", "ユーザーIDまたはパスワードが間違っています");
      }

      const dbPassword = user[1] ? user[1].toString().trim() : "";
      const inputPassword = data.password ? data.password.toString().trim() : "";

      if (user[6] !== true) {
        if (isBannedUserRow(user)) {
          // 凍結されていることは、パスワードが合っている本人にだけ伝える
          if (!verifyPassword(dbPassword, inputPassword)) {
            recordAttemptFailure(loginAttemptKey, loginAttempts, 600);
            return createRes("error", "ユーザーIDまたはパスワードが間違っています");
          }
          return createRes("error", USER_BANNED_MESSAGE);
        }
        return createRes("error", "メール認証が完了していません。");
      }

      if (verifyPassword(dbPassword, inputPassword)) {
        clearAttemptFailures(loginAttemptKey);
        if (!dbPassword.startsWith("v2$")) sheetUser.getRange(userIndex + 1, 2).setValue(hashPassword(inputPassword));
        const loginResult = {
          userId: user[0],
          email: user[0],
          name: cleanCell(user[2]),
          profileImage: user[4] || ""
        };
        loginResult.sessionToken = createUserSessionToken(cleanCell(user[0]), cleanCell(user[12]));
        if (cleanCell(user[0]) === ADMIN_USER_ID) loginResult.adminToken = createAdminSessionToken();
        return createRes("success", loginResult);
      } else {
        recordAttemptFailure(loginAttemptKey, loginAttempts, 600);
        return createRes("error", "ユーザーIDまたはパスワードが間違っています");
      }
    }

    if (mode === "verify_face_1toN") {
      return createRes("error", "顔認証にはユーザーIDの入力が必要です。");
    }

    if (mode === "verify_face_for_user") {
      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("error", "登録データがありません");

      const userId = data.userId ? data.userId.toString().trim() : "";
      const currentLandmarks = data.currentFeatures;
      const currentSamples = Array.isArray(data.currentFeaturesSamples) ? data.currentFeaturesSamples : [];
      if (!userId) return createRes("error", "顔認証前にユーザーIDを入力してください。");
      // 顔は写真などでまねされる可能性があるため、パスワードも必ず確認する
      const facePassword = data.password ? data.password.toString().trim() : "";
      if (FACE_LOGIN_REQUIRES_PASSWORD && !facePassword) return createRes("error", "顔認証にはパスワードの入力も必要です。画面を読み込み直してください");
      // パスワードの総当たりに使えないよう、試行回数はパスワードのログインと合わせて数える
      const faceLoginKey = "login-attempt-" + normalizeUserId(userId.slice(0, 64));
      const faceLoginFailures = getAttemptCount(faceLoginKey);
      if (FACE_LOGIN_REQUIRES_PASSWORD && faceLoginFailures >= 10) return createRes("error", "ログイン試行回数が上限に達しました。10分後にもう一度お試しください");
      const faceAttemptKey = "face-attempt-" + normalizeUserId(userId).slice(0, 64);
      const faceAttempts = getAttemptCount(faceAttemptKey);
      if (faceAttempts >= 5) return createRes("error", "顔認証の試行回数が上限に達しました。10分後にもう一度お試しください");
      if (!Array.isArray(currentLandmarks)) return createRes("error", "顔情報を取得できませんでした。");
      if (currentSamples.length < 2) return createRes("error", "顔情報を安定して取得できませんでした。もう一度お試しください。");

      const rows = sheetUser.getDataRange().getValues();
      const faceRowIndex = findUserRowIndex(rows, userId);
      const userRow = faceRowIndex >= 0 ? rows[faceRowIndex] : null;

      // パスワードが合うまでは、そのIDがあるか、顔を登録しているかなどを教えない
      if (!userRow) return createRes("error", "ユーザーIDまたは顔情報を確認できませんでした");
      if (FACE_LOGIN_REQUIRES_PASSWORD && !verifyPassword(cleanCell(userRow[1]), facePassword)) {
        recordAttemptFailure(faceLoginKey, faceLoginFailures, 600);
        return createRes("error", "ユーザーIDまたはパスワードが間違っています");
      }
      // 顔認証は本人がカメラの前にいることまでは確かめられないため、全員の情報を扱える管理者には使わせない
      if (cleanCell(userRow[0]) === ADMIN_USER_ID) return createRes("error", "管理者アカウントは顔認証を使えません。パスワードでログインしてください");
      if (userRow[6] !== true) return createRes("error", isBannedUserRow(userRow) ? USER_BANNED_MESSAGE : "メール認証が完了していません。");
      if (!userRow[3]) return createRes("error", "このユーザーには顔情報が登録されていません。");

      try {
        const registeredLandmarks = JSON.parse(userRow[3]);
        const scores = currentSamples.map(sample => getFaceDistance(sample, registeredLandmarks));
        scores.push(getFaceDistance(currentLandmarks, registeredLandmarks));
        const validScores = scores.filter(score => score !== null).sort((a, b) => a - b);
        const passingScores = validScores.filter(score => score <= 0.06);
        const requiredPasses = Math.max(3, Math.ceil(validScores.length * 0.6));
        const claimedMedian = medianNumber(validScores);
        if (validScores.length < 3 || passingScores.length < requiredPasses || claimedMedian === null || claimedMedian > 0.06) {
          recordAttemptFailure(faceAttemptKey, faceAttempts, 600);
          return createRes("error", "顔情報が一致しませんでした。明るい場所で正面を向いて、もう一度お試しください。");
        }

        for (let i = 1; i < rows.length; i++) {
          if (rows[i] === userRow || rows[i][6] !== true || !rows[i][3]) continue;
          try {
            const otherLandmarks = JSON.parse(rows[i][3]);
            const otherScores = currentSamples.slice(0, 4).map(sample => getFaceDistance(sample, otherLandmarks)).filter(score => score !== null).sort((a, b) => a - b);
            const otherMedian = medianNumber(otherScores);
            if (otherScores.length >= 3 && otherMedian !== null && otherMedian <= claimedMedian + 0.003) {
              recordAttemptFailure(faceAttemptKey, faceAttempts, 600);
              return createRes("error", "安全のため顔だけでは本人を特定できませんでした。パスワードでログインしてください。");
            }
          } catch (otherFaceError) {
            console.warn("顔情報の比較を一件スキップしました", otherFaceError);
          }
        }

        const faceLoginResult = {
          userId: userRow[0],
          email: userRow[0],
          name: cleanCell(userRow[2]),
          profileImage: userRow[4] || ""
        };
        clearAttemptFailures(faceAttemptKey);
        clearAttemptFailures(faceLoginKey);
        faceLoginResult.sessionToken = createUserSessionToken(cleanCell(userRow[0]), cleanCell(userRow[12]));
        return createRes("success", faceLoginResult);
      } catch (e) {
        recordAttemptFailure(faceAttemptKey, faceAttempts, 600);
        return createRes("error", "顔情報を確認できませんでした。");
      }
    }

    if (mode === "updateProfile") {
      const email = data.email;
      const name = data.name;
      const profileImage = data.profileImage;
      const grade = cleanCell(data.grade);
      const dept = cleanCell(data.dept);
      if (!cleanCell(name) || String(name).length > 50) return createRes("error", "表示名は50文字以内で入力してください");
      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("error", "ユーザーが見つかりません");
      ensureUserSchoolColumns(sheetUser);
      const rows = sheetUser.getDataRange().getValues();

      let userRowIndex = -1;
      for (let i = 0; i < rows.length; i++) {
        if (rows[i][0] === email) {
          userRowIndex = i + 1;
          break;
        }
      }

      if (userRowIndex !== -1) {
        // 管理者かどうかはユーザーIDで、先生かどうかは保存済みの値（管理者が設定したもの）で決める
        const isAdminUser = cleanCell(rows[userRowIndex - 1][0]) === ADMIN_USER_ID;
        const isTeacher = !isAdminUser && cleanCell(rows[userRowIndex - 1][13]) === TEACHER_GRADE;
        const hasRole = isAdminUser || isTeacher;
        const savingGrade = isAdminUser ? ADMIN_GRADE : isTeacher ? TEACHER_GRADE : grade;
        if (isReservedDisplayName(rows[userRowIndex - 1][0], name)) return createRes("error", RESERVED_NAME_MESSAGE);
        if (!hasRole && grade === ADMIN_GRADE) return createRes("error", "「管理者」は設定できません");
        if (!hasRole && grade === TEACHER_GRADE) return createRes("error", "「先生」は管理者が設定します。管理者に依頼してください");
        if (!hasRole && !SCHOOL_GRADES.includes(grade)) return createRes("error", "学年を選択してください");
        if (!isValidDepartment(savingGrade, dept)) return createRes("error", "学科を選択してください");
        if (profileImage && String(profileImage).length > 49000) {
          return createRes("error", "プロフィール画像のデータが大きすぎます。画像を選び直してください");
        }
        if (profileImage && !isSafeProfileImage(profileImage)) return createRes("error", "プロフィール画像の形式を確認してください");
        sheetUser.getRange(userRowIndex, 3).setValue(safeSheetText(name, 50));
        sheetUser.getRange(userRowIndex, 14, 1, 2).setValues([[savingGrade, dept]]);
        if (profileImage) {
          sheetUser.getRange(userRowIndex, 5).setValue(profileImage);
        }
        return createRes("success", "PROFILE_UPDATED");
      } else {
        return createRes("error", "対象ユーザーが見つかりません");
      }
    }

    if (mode === "updateFaceFeatures") {
      const email = data.email;
      if (normalizeUserId(email) === ADMIN_USER_ID) return createRes("error", "管理者アカウントには顔認証を登録できません");
      const faceFeatures = data.faceFeatures;
      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("error", "ユーザーが見つかりません");
      const rows = sheetUser.getDataRange().getValues();

      let userRowIndex = -1;
      for (let i = 0; i < rows.length; i++) {
        if (rows[i][0] === email) {
          userRowIndex = i + 1;
          break;
        }
      }

      if (userRowIndex !== -1) {
        if (!isValidFaceFeatures(faceFeatures)) {
          return createRes("error", "顔情報の形式が正しくないか、データが大きすぎます");
        }
        sheetUser.getRange(userRowIndex, 4).setValue(faceFeatures);
        return createRes("success", "顔認証情報をアップデートしました");
      } else {
        return createRes("error", "対象ユーザーが見つかりません");
      }
    }

    if (mode === "getRecruitments") {
      if (!sheetRecruit || sheetRecruit.getLastRow() <= 1) return createRes("success", []);

      const recruitLastRow = sheetRecruit.getLastRow();
      const rows = sheetRecruit.getRange(1, 1, recruitLastRow, 8).getValues();
      const blockLastRow = sheetBlock ? sheetBlock.getLastRow() : 0;
      const blockRows = sheetBlock && blockLastRow > 1 ? sheetBlock.getRange(1, 1, blockLastRow, 4).getValues() : [];
      const blockedPairs = {};
      for (let i = 1; i < blockRows.length; i++) {
        if (blockRows[i][3] === "解除") continue;
        const first = cleanCell(blockRows[i][0]);
        const second = cleanCell(blockRows[i][1]);
        if (!first || !second) continue;
        blockedPairs[[first, second].sort().join("\u0001")] = true;
      }
      const now = Date.now();
      let list = [];
      const userRows = sheetUser && sheetUser.getLastRow() > 0 ? sheetUser.getDataRange().getValues() : [];

      for (let i = 1; i < rows.length; i++) {
        const postTime = new Date(rows[i][4]).getTime();

        if (Number.isNaN(postTime)) continue;

        const durationMinutes = normalizeRecruitmentDuration(rows[i][7]);
        const expiresAt = postTime + durationMinutes * 60 * 1000;

        const blockKey = [cleanCell(data.email), cleanCell(rows[i][5])].sort().join("\u0001");
        if (now < expiresAt && !blockedPairs[blockKey]) {
          const authorRow = findUserRow(userRows, rows[i][5]);
          const author = currentRecruitAuthor(authorRow, rows[i]);
          list.push({
            name: author.name,
            grade: author.grade,
            dept: author.dept,
            content: rows[i][3],
            time: postTime,
            email: rows[i][5],
            profileImage: getPublicProfileImage(authorRow),
            tags: rows[i][6] || "",
            durationMinutes: durationMinutes
          });
        }
      }

      return createRes("success", list);
    }

    if (mode === "postRecruitment") {
      if (!sheetRecruit) return createRes("error", "シートが存在しません");
      if (!cleanCell(data.content) || String(data.content).length > 2000) return createRes("error", "募集内容は2000文字以内で入力してください");
      if (String(data.tags || "").length > 500) return createRes("error", "タグが長すぎます");

      const requesterId = cleanCell(data.email);
      if (!requesterId || !sheetUser) return createRes("error", "ログイン情報を確認できませんでした");
      ensureUserSchoolColumns(sheetUser);
      const userRows = sheetUser.getDataRange().getValues();
      const requester = findUserRow(userRows, requesterId);
      if (!requester || requester[6] !== true) return createRes("error", "ログイン情報を確認できませんでした");
      const savedGrade = displayGrade(requester[0], requester[13]);
      const savedDept = cleanCell(requester[14]);
      if (!(SCHOOL_GRADES.includes(savedGrade) || savedGrade === TEACHER_GRADE || savedGrade === ADMIN_GRADE) || !isValidDepartment(savedGrade, savedDept)) return createRes("error", "マイページで学年と学科を設定してから投稿してください");
      const savedName = getUserDisplayName(requester, requesterId);

      // 読んでから書くまでの間にほかの人の削除が入ると行番号がずれるので、順番に処理する
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(WRITE_LOCK_WAIT_MS)) return createRes("error", "混み合っています。少し待ってからお試しください");
      try {
        SpreadsheetApp.flush(); // 鍵を待つ間にほかの処理が書いた内容を、読み直せるようにする
        ensureRecruitmentDurationColumn(sheetRecruit);
        const rows = sheetRecruit.getLastRow() > 0 ? sheetRecruit.getDataRange().getValues() : [];
        let existingRowIndex = -1;
        for (let i = 1; i < rows.length; i++) {
          if (rows[i][5] === requesterId) {
            existingRowIndex = i + 1;
            break;
          }
        }
        const durationMinutes = normalizeRecruitmentDuration(data.durationMinutes);
        const rowData = [safeSheetText(savedName, 50), safeSheetText(savedGrade, 30), safeSheetText(savedDept, 50), safeSheetText(data.content, 2000), new Date(), requesterId, safeSheetText(data.tags || "", 500), durationMinutes];

        if (existingRowIndex !== -1) {
          sheetRecruit.getRange(existingRowIndex, 1, 1, 8).setValues([rowData]);
          return createRes("success", "UPDATED");
        } else {
          sheetRecruit.appendRow(rowData);
          return createRes("success", "CREATED");
        }
      } finally {
        SpreadsheetApp.flush();
        lock.releaseLock();
      }
    }

    if (mode === "deleteRecruitment") {
      if (!sheetRecruit || sheetRecruit.getLastRow() <= 1) return createRes("success", "NOT_FOUND");
      const myEmail = data.email;
      const removed = removeRecruitRows(sheetRecruit, row => row[5] === myEmail, 1);
      if (removed === null) return createRes("error", "混み合っています。少し待ってからお試しください");
      return createRes("success", removed ? "DELETED" : "NOT_FOUND");
    }

    if (mode === "sendReaction") {
      const fromUser = cleanCell(data.from);
      const toUser = cleanCell(data.to);
      const reaction = cleanCell(data.reaction);
      if (!fromUser || !toUser || fromUser === toUser || !REACTION_TYPES.includes(reaction)) return createRes("error", "リアクションを確認できませんでした");
      const userRows = sheetUser && sheetUser.getLastRow() > 1 ? sheetUser.getDataRange().getValues() : [];
      if (!findUserRow(userRows, toUser)) return createRes("error", "相手が見つかりません");
      if (isBlockedBetween(sheetBlock, fromUser, toUser)) return createRes("error", "ブロック中の相手には送信できません");
      if (!claimCooldown("reaction-" + base64UrlEncode(fromUser + "\n" + toUser + "\n" + reaction), 600)) return createRes("error", "同じリアクションは、少し時間をおいてから送れます");
      if (!saveReaction(ss, fromUser, toUser, reaction)) return createRes("error", "混み合っています。数秒後にもう一度お試しください");
      return createRes("success", "REACTION_SENT");
    }

    if (mode === "getReactions") {
      const myEmail = cleanCell(data.email);
      const userRows = sheetUser && sheetUser.getLastRow() > 1 ? sheetUser.getDataRange().getValues() : [];
      const items = readReceivedReactions(ss, myEmail, getBlockedPartnerIds(sheetBlock, myEmail))
        .map(item => {
          const row = findUserRow(userRows, item.from);
          if (!row) return null; // 退会したユーザーの分は出さない
          return { id: item.id, from: item.from, fromName: getUserDisplayName(row, item.from), profileImage: getPublicProfileImage(row), reaction: item.reaction, time: item.time, unread: item.unread };
        })
        .filter(Boolean)
        .slice(0, 30);
      return createRes("success", items);
    }

    if (mode === "markReactionsRead") {
      const myEmail = cleanCell(data.email);
      const ids = new Set((Array.isArray(data.ids) ? data.ids : []).map(cleanCell).filter(Boolean).slice(0, 50));
      const reactionSheet = ss.getSheetByName(REACTION_SHEET);
      if (reactionSheet && reactionSheet.getLastRow() > 1 && ids.size > 0) {
        const rows = reactionSheet.getRange(2, 1, reactionSheet.getLastRow() - 1, REACTION_HEADERS.length).getValues();
        rows.forEach((row, index) => {
          if (ids.has(cleanCell(row[0])) && cleanCell(row[2]) === myEmail && row[5] === "unread") reactionSheet.getRange(index + 2, 6).setValue("read");
        });
      }
      return createRes("success", "REACTIONS_READ");
    }

    if (mode === "notifyFirebaseMessage") {
      const fromUser = cleanCell(data.from);
      const toUser = cleanCell(data.to);
      const messageText = maskUnsafeChars(cleanCell(data.text)).slice(0, 2000);
      if (!fromUser || !toUser || fromUser === toUser || !messageText) return createRes("error", "通知情報が正しくありません");
      const userRows = sheetUser && sheetUser.getLastRow() > 1 ? sheetUser.getDataRange().getValues() : [];
      const senderRow = findUserRow(userRows, fromUser);
      const recipientRow = findUserRow(userRows, toUser);
      if (!senderRow || !recipientRow || isBlockedBetween(sheetBlock, fromUser, toUser)) return createRes("error", "通知対象を確認できません");
      const recipientLineId = cleanCell(recipientRow[11]);
      if (recipientLineId) notifyLineNewMessage(recipientLineId, toUser, fromUser, getUserDisplayName(senderRow, fromUser), messageText, 0);
      sendWebPushNotification(ss, toUser, fromUser, getUserDisplayName(senderRow, fromUser), Boolean(parsePostReference(messageText)));
      return createRes("success", "NOTIFIED");
    }

    if (mode === "sendMessage") {
      if (!sheetChat) return createRes("error", "チャットシートが存在しません");

      const fromUser = cleanCell(data.from);
      const toUser = cleanCell(data.to);
      const messageText = maskUnsafeChars(cleanCell(data.text));
      const requestId = cleanCell(data.requestId).slice(0, 100);
      // 返信先は相手のメッセージIDだけを保存し、引用の中身は画面側で元のメッセージから作る
      const replyTo = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(cleanCell(data.replyTo)) ? cleanCell(data.replyTo) : "";
      if (!fromUser || !toUser || fromUser === toUser) return createRes("error", "送信先が正しくありません");
      if (!requestId || !/^[A-Za-z0-9._:-]+$/.test(requestId)) return createRes("error", "送信情報を確認できませんでした。ページを再読み込みしてください");
      if (messageText.length > 2000) return createRes("error", "メッセージは2000文字以内で入力してください");
      const messageUserRows = sheetUser && sheetUser.getLastRow() > 1 ? sheetUser.getDataRange().getValues() : [];
      const senderRow = findUserRow(messageUserRows, fromUser);
      const recipientRow = findUserRow(messageUserRows, toUser);
      if (!senderRow || !recipientRow) return createRes("error", "ユーザーが見つかりません");
      if (isBlockedBetween(sheetBlock, fromUser, toUser)) return createRes("error", "ブロック中の相手には送信できません");

      ensureChatColumns(sheetChat);
      if (sheetChatCopy) ensureChatColumns(sheetChatCopy);

      const attachmentInput = Array.isArray(data.attachments) ? data.attachments.slice(0, 8) : [];
      let attachmentUrls = [];

      if (!messageText && attachmentInput.length === 0) return createRes("error", "メッセージを入力してください");
      if (chatMessageExists(sheetChat, fromUser, requestId)) return createRes("success", "SENT");

      const lock = LockService.getScriptLock();
      let lockAcquired = false;
      try {
        if (attachmentInput.length > 0) {
          attachmentUrls = saveChatAttachments(attachmentInput, fromUser);
        }

        if (attachmentInput.length > 0 && attachmentUrls.length !== attachmentInput.length) {
          return createRes("error", "画像の保存に失敗しました。画像の容量またはDriveの共有設定を確認してください");
        }

        if (!messageText && attachmentUrls.length === 0) {
          return createRes("error", "画像を保存できませんでした。枚数や容量を確認してください");
        }

        lockAcquired = lock.tryLock(WRITE_LOCK_WAIT_MS);

        if (!lockAcquired) {
          deleteChatAttachmentUrls(attachmentUrls);
          return createRes("error", "チャットの保存処理が混み合っています。数秒後にもう一度お試しください");
        }

        SpreadsheetApp.flush(); // 鍵を待つ間にほかの処理が書いた内容を、読み直せるようにする
        if (chatMessageExists(sheetChat, fromUser, requestId)) {
          deleteChatAttachmentUrls(attachmentUrls);
          return createRes("success", "SENT");
        }

        const now = new Date();
        const messageId = requestId;
        const rowData = [fromUser, toUser, safeSheetText(messageText, 2000), now, "unread", messageId, "active", JSON.stringify(attachmentUrls), replyTo];

        appendChatRow(sheetChat, rowData);

        if (sheetChatCopy) {
          try {
            appendChatRow(sheetChatCopy, rowData);
          } catch (copyError) {
            console.error("chat-copyへのバックアップ保存失敗", copyError);
          }
        }
      } catch (e) {
        console.error("チャット送信失敗", e);
        deleteChatAttachmentUrls(attachmentUrls);
        const errorDetail = String(e && e.message ? e.message : e).replace(/\s+/g, " ").slice(0, 240);
        return createRes("error", `チャットシートへの保存に失敗しました。診断情報: ${errorDetail}`);
      } finally {
        if (lockAcquired && lock.hasLock()) {
          SpreadsheetApp.flush();
          lock.releaseLock();
        }
      }

      const senderName = getUserDisplayName(senderRow, fromUser);
      const recipientLineId = cleanCell(recipientRow[11]);
      if (recipientLineId) notifyLineNewMessage(recipientLineId, toUser, fromUser, senderName, messageText, attachmentUrls.length);

      const pushBody = `${senderName} さんからメッセージが届きました：${messageText || "画像が送信されました"}`.slice(0, 240);
      sendAndroidPushNotification(ss, toUser, "平工マッチング：新着メッセージ", pushBody, fromUser);
      sendWebPushNotification(ss, toUser, fromUser, senderName, Boolean(parsePostReference(messageText)));

      return createRes("success", "SENT");
    }

    if (mode === "getMessages") {
      if (!sheetChat || sheetChat.getLastRow() <= 1) return createRes("success", []);
      if (isBlockedBetween(sheetBlock, data.user1, data.user2)) return createRes("success", []);
      const rows = getChatRows(sheetChat);
      const hiddenAt = getChatHiddenAt(sheetHiddenChat, data.user1, data.user2);
      let msgs = [];
      for (let i = 1; i < rows.length; i++) {
        const isPair = (rows[i][0] === data.user1 && rows[i][1] === data.user2) ||
          (rows[i][0] === data.user2 && rows[i][1] === data.user1);
        const sentAt = new Date(rows[i][3]).getTime();
        const isAfterHidden = !hiddenAt || Number.isNaN(sentAt) || sentAt > hiddenAt;

        if (isPair && isAfterHidden) {
          let attachments = [];
          try {
            const parsedAttachments = rows[i][7] ? JSON.parse(rows[i][7]) : [];
            if (Array.isArray(parsedAttachments)) attachments = parsedAttachments;
          } catch (e) {
            attachments = [];
          }

          msgs.push({
            messageId: rows[i][5] || `legacy-${i + 1}`,
            from: rows[i][0],
            text: rows[i][2],
            sentAt: rows[i][3],
            isRead: rows[i][4] === "read",
            isUnsent: rows[i][6] === "unsent",
            attachments,
            replyTo: cleanCell(rows[i][8])
          });
        }
      }
      return createRes("success", msgs);
    }

    if (mode === "unsendMessage") {
      if (!sheetChat) return createRes("error", "チャットシートが存在しません");

      ensureChatColumns(sheetChat);

      const userId = String(data.userId || "").trim();
      const messageId = String(data.messageId || "").trim();
      if (!userId || !messageId) return createRes("error", "送信取り消しに必要な情報が不足しています");

      const rows = getChatRows(sheetChat);
      let targetRowIndex = -1;

      for (let i = 1; i < rows.length; i++) {
        const rowMessageId = rows[i][5] || `legacy-${i + 1}`;
        if (rowMessageId === messageId && rows[i][0] === userId) {
          targetRowIndex = i + 1;
          break;
        }
      }

      if (targetRowIndex === -1) return createRes("error", "取り消せるメッセージが見つかりません");

      const unsentAttachments = parseAttachmentCell(rows[targetRowIndex - 1][7]);
      sheetChat.getRange(targetRowIndex, 3).setValue("このメッセージは送信取り消しされました。");
      if (!sheetChat.getRange(targetRowIndex, 6).getValue()) {
        sheetChat.getRange(targetRowIndex, 6).setValue(messageId);
      }
      sheetChat.getRange(targetRowIndex, 7).setValue("unsent");
      sheetChat.getRange(targetRowIndex, 8).setValue("[]");
      deleteChatAttachmentUrls(unsentAttachments); // 画面から消すだけでなく、Driveの画像も削除する
      return createRes("success", "MESSAGE_UNSENT");
    }

    if (mode === "deleteChatHistory") {
      const userId = String(data.userId || "").trim();
      const targetUserId = String(data.targetUserId || "").trim();
      if (!userId || !targetUserId || userId === targetUserId) {
        return createRes("error", "削除対象のチャットが正しくありません");
      }

      const hiddenChatSheet = sheetHiddenChat || getOrCreateSheet(ss, "チャット非表示", ["UserID", "相手UserID", "非表示日時"]);
      const rows = hiddenChatSheet.getLastRow() > 1 ? hiddenChatSheet.getDataRange().getValues() : [];
      const now = new Date();
      let foundRowIndex = -1;

      for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] === userId && rows[i][1] === targetUserId) {
          foundRowIndex = i + 1;
          break;
        }
      }

      if (foundRowIndex === -1) {
        hiddenChatSheet.appendRow([userId, targetUserId, now]);
      } else {
        hiddenChatSheet.getRange(foundRowIndex, 3).setValue(now);
      }

      return createRes("success", "CHAT_HISTORY_HIDDEN");
    }

    if (mode === "getChatPartners") {
      if (!sheetChat || sheetChat.getLastRow() <= 1) return createRes("success", []);
      const rows = getChatRows(sheetChat);
      const myEmail = data.email;
      let partnersSet = new Set();
      const latestByPartner = {};
      const hiddenAtByPartner = {};
      if (sheetHiddenChat && sheetHiddenChat.getLastRow() > 1) {
        const hiddenRows = sheetHiddenChat.getDataRange().getValues();
        for (let i = 1; i < hiddenRows.length; i++) {
          if (hiddenRows[i][0] !== myEmail) continue;
          const partner = hiddenRows[i][1];
          const hiddenAt = new Date(hiddenRows[i][2]).getTime();
          if (!Number.isNaN(hiddenAt) && hiddenAt > (hiddenAtByPartner[partner] || 0)) {
            hiddenAtByPartner[partner] = hiddenAt;
          }
        }
      }

      for (let i = 1; i < rows.length; i++) {
        const fromUser = rows[i][0];
        const toUser = rows[i][1];
        const sentAt = new Date(rows[i][3]).getTime();
        const partner = fromUser === myEmail ? toUser : fromUser;
        const hiddenAt = hiddenAtByPartner[partner] || 0;
        const isAfterHidden = !hiddenAt || Number.isNaN(sentAt) || sentAt > hiddenAt;

        if (!isAfterHidden || rows[i][6] === "unsent") continue;

        if (fromUser === myEmail) {
          partnersSet.add(toUser);
        } else if (toUser === myEmail) {
          partnersSet.add(fromUser);
        }
        if (fromUser === myEmail || toUser === myEmail) {
          const current = latestByPartner[partner];
          if (!current || sentAt >= current.sentAt) latestByPartner[partner] = { text: rows[i][2] || "", sentAt: sentAt };
        }
      }

      const partnerEmails = Array.from(partnersSet);
      let partnerList = [];

      const userRows = (sheetUser && sheetUser.getLastRow() > 0) ? sheetUser.getDataRange().getValues() : [];
      const blockRows = sheetBlock && sheetBlock.getLastRow() > 1 ? sheetBlock.getDataRange().getValues() : [];
      partnerEmails.forEach(pEmail => {
        if (isBlockedInRows(blockRows, myEmail, pEmail)) return;
        const userRow = findUserRow(userRows, pEmail);
        const pName = getUserDisplayName(userRow, pEmail || "未設定");
        const latest = latestByPartner[pEmail] || {};
        partnerList.push({ email: pEmail, name: pName, profileImage: getPublicProfileImage(userRow), preview: cleanCell(latest.text), sentAt: latest.sentAt || 0 });
      });

      return createRes("success", partnerList);
    }

    if (mode === "blockUser") {
      const blockerId = String(data.blockerId || "").trim();
      const blockedId = String(data.blockedId || "").trim();
      if (!blockerId || !blockedId || blockerId === blockedId) {
        return createRes("error", "ブロック対象が正しくありません");
      }
      if (!userExists(sheetUser, blockedId)) {
        return createRes("error", "対象ユーザーが見つかりません");
      }
      if (!userExists(sheetUser, blockerId)) return createRes("error", "ログインユーザーが見つかりません");

      const blockSheet = sheetBlock || getOrCreateSheet(ss, "ブロック", [
        "ブロックしたUserID", "ブロックされたUserID", "ブロック日時", "状態"
      ]);
      const rows = blockSheet.getLastRow() > 1 ? blockSheet.getDataRange().getValues() : [];
      for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] === blockerId && rows[i][1] === blockedId && rows[i][3] !== "解除") {
          return createRes("success", "ALREADY_BLOCKED");
        }
      }

      blockSheet.appendRow([blockerId, blockedId, new Date(), "有効"]);
      return createRes("success", "BLOCKED");
    }

    if (mode === "unblockUser") {
      const blockerId = String(data.blockerId || "").trim();
      const blockedId = String(data.blockedId || "").trim();
      if (!sheetBlock || sheetBlock.getLastRow() <= 1) return createRes("success", "UNBLOCKED");
      const rows = sheetBlock.getDataRange().getValues();
      for (let i = rows.length - 1; i >= 1; i--) {
        if (rows[i][0] === blockerId && rows[i][1] === blockedId && rows[i][3] !== "解除") {
          sheetBlock.getRange(i + 1, 4).setValue("解除");
        }
      }
      return createRes("success", "UNBLOCKED");
    }

    if (mode === "getBlockedUsers") {
      const blockerId = String(data.blockerId || "").trim();
      const rows = sheetBlock && sheetBlock.getLastRow() > 1 ? sheetBlock.getDataRange().getValues() : [];
      const userRows = sheetUser && sheetUser.getLastRow() > 1 ? sheetUser.getDataRange().getValues() : [];
      const blockedIds = [];

      for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] === blockerId && rows[i][3] !== "解除") {
          const blockedId = rows[i][1];
          const userRow = userRows.find(row => row[0] === blockedId || row[5] === blockedId);
          blockedIds.push({
            userId: blockedId,
            name: userRow ? (userRow[2] || "未設定") : "未設定"
          });
        }
      }

      return createRes("success", blockedIds);
    }

    if (mode === "reportContent") {
      const reporterId = String(data.reporterId || "").trim();
      const targetUserId = String(data.targetUserId || "").trim();
      const targetType = String(data.targetType || "").trim();
      const targetId = String(data.targetId || "").trim();
      const reason = String(data.reason || "").trim();
      const allowedTargetTypes = ["recruitment", "message", "user"];
      const allowedReasons = ["嫌がらせ・迷惑行為", "不適切な内容", "性的な内容", "脅迫・危険な発言", "個人情報の掲載", "なりすまし", "スパム", "その他"];

      if (!reporterId || !targetUserId || !targetType || !reason) {
        return createRes("error", "通報に必要な情報が不足しています");
      }
      if (!allowedTargetTypes.includes(targetType) || !allowedReasons.includes(reason)) return createRes("error", "通報内容が正しくありません");
      if (String(data.targetContent || "").length > 3000 || String(data.detail || "").length > 2000) {
        return createRes("error", "通報内容が長すぎます");
      }
      if (!userExists(sheetUser, targetUserId)) {
        return createRes("error", "通報対象のユーザーが見つかりません");
      }

      const reportSheet = sheetReport || getOrCreateSheet(ss, "通報", [
        "通報ID", "通報者UserID", "対象UserID", "対象種類", "対象ID",
        "対象内容", "通報理由", "詳細", "通報日時", "対応状況", "管理者メモ"
      ]);
      const reportId = Utilities.getUuid();
      reportSheet.appendRow([
        reportId,
        reporterId,
        targetUserId,
        targetType,
        targetId,
        safeSheetText(data.targetContent || "", 3000),
        safeSheetText(reason, 100),
        safeSheetText(data.detail || "", 2000),
        new Date(),
        "未対応",
        ""
      ]);
      return createRes("success", "REPORTED");
    }

    // ===== お問い合わせ（ログインしていなくても送れる） =====
    if (mode === "submitContact") {
      const category = cleanCell(data.category);
      const name = cleanCell(data.name).slice(0, 50);
      const email = cleanCell(data.email).toLowerCase().slice(0, 254);
      const userId = cleanCell(data.userId).slice(0, 64);
      const message = cleanCell(data.message);
      if (!CONTACT_CATEGORIES.includes(category)) return createRes("error", "お問い合わせの種類を選んでください");
      if (!name) return createRes("error", "お名前を入力してください");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return createRes("error", "返信用のメールアドレスを正しく入力してください");
      if (!message || message.length > 2000) return createRes("error", "内容は2000文字以内で入力してください");
      if (cleanCell(data.website)) return createRes("success", "CONTACT_RECEIVED"); // ロボット対策（画面には出ない欄に入力があれば記録しない）
      if (!claimCooldown("contact-" + email, 120)) return createRes("error", "続けて送信できません。2分ほど待ってからもう一度お試しください");
      const hourKey = "contact-count-" + Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyyMMddHH");
      const cache = CacheService.getScriptCache();
      const hourCount = Number(cache.get(hourKey) || 0);
      if (hourCount >= 30) return createRes("error", "ただいまお問い合わせが混み合っています。時間をおいてお試しください");
      cache.put(hourKey, String(hourCount + 1), 3600);

      const contactSheet = getOrCreateSheet(ss, "問い合わせ", ["受付日時", "問い合わせID", "種類", "お名前", "メールアドレス", "ユーザID", "内容", "対応状況", "管理者メモ"]);
      const contactId = Utilities.getUuid();
      contactSheet.appendRow([new Date(), contactId, category, safeSheetText(name, 50), safeSheetText(email, 254), safeSheetText(userId, 64), safeSheetText(message, 2000), "未対応", ""]);
      try {
        const notifyTo = PropertiesService.getScriptProperties().getProperty("CONTACT_NOTIFY_EMAIL") || Session.getEffectiveUser().getEmail();
        if (notifyTo) {
          MailApp.sendEmail({
            to: notifyTo, name: MAIL_SENDER_NAME, replyTo: email,
            subject: `【${MAIL_SENDER_NAME}】お問い合わせ：${category}`,
            body: [`種類：${category}`, `お名前：${name}`, `メールアドレス：${email}`, `ユーザID：${userId || "（未入力）"}`, "", message, "", "このメールに返信すると、お問い合わせした人に届きます。管理画面の「お問い合わせ」からも確認できます。"].join("\n")
          });
        }
      } catch (mailError) {
        console.error("お問い合わせの通知メールを送れませんでした", mailError);
      }
      return createRes("success", "CONTACT_RECEIVED");
    }

    if (mode === "adminGetContacts") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const contactSheet = ss.getSheetByName("問い合わせ");
      const rows = contactSheet && contactSheet.getLastRow() > 1 ? contactSheet.getDataRange().getValues() : [];
      const contacts = [];
      for (let i = 1; i < rows.length; i++) {
        const at = rows[i][0] instanceof Date ? Utilities.formatDate(rows[i][0], "Asia/Tokyo", "yyyy/MM/dd HH:mm") : cleanCell(rows[i][0]);
        contacts.push({ receivedAt: at, contactId: cleanCell(rows[i][1]), category: cleanCell(rows[i][2]), name: cleanCell(rows[i][3]), email: cleanCell(rows[i][4]), userId: cleanCell(rows[i][5]), message: cleanCell(rows[i][6]), status: cleanCell(rows[i][7]) || "未対応", adminMemo: cleanCell(rows[i][8]) });
      }
      return createRes("success", contacts);
    }

    if (mode === "adminUpdateContactStatus") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const contactSheet = ss.getSheetByName("問い合わせ");
      const contactId = cleanCell(data.contactId);
      const nextStatus = cleanCell(data.status);
      if (!["未対応", "対応中", "対応済み"].includes(nextStatus)) return createRes("error", "対応状況が正しくありません");
      if (!contactSheet || contactSheet.getLastRow() <= 1) return createRes("error", "お問い合わせが見つかりません");
      const ids = contactSheet.getRange(2, 2, contactSheet.getLastRow() - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (cleanCell(ids[i][0]) !== contactId) continue;
        contactSheet.getRange(i + 2, 8).setValue(nextStatus);
        if (data.adminMemo !== undefined) contactSheet.getRange(i + 2, 9).setValue(safeSheetText(data.adminMemo, 2000));
        return createRes("success", "CONTACT_UPDATED");
      }
      return createRes("error", "お問い合わせが見つかりません");
    }

    if (mode === "getReports") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      const rows = sheetReport && sheetReport.getLastRow() > 1 ? sheetReport.getDataRange().getValues() : [];
      const reports = [];
      for (let i = 1; i < rows.length; i++) {
        reports.push({
          reportId: rows[i][0], reporterId: rows[i][1], targetUserId: rows[i][2],
          targetType: rows[i][3], targetId: rows[i][4], targetContent: rows[i][5],
          reason: rows[i][6], detail: rows[i][7], reportedAt: rows[i][8],
          status: rows[i][9] || "未対応", adminMemo: rows[i][10] || ""
        });
      }
      return createRes("success", reports);
    }

    if (mode === "updateReportStatus") {
      if (!isAdminRequest(data)) return createRes("error", "管理者権限がありません。再ログインしてください");
      if (!sheetReport || sheetReport.getLastRow() <= 1) return createRes("error", "通報が見つかりません");
      const reportId = String(data.reportId || "").trim();
      const nextStatus = String(data.status || "未対応").trim();
      if (!["未対応", "確認中", "対応済み", "却下"].includes(nextStatus)) return createRes("error", "対応状況が正しくありません");
      if (String(data.adminMemo || "").length > 2000) return createRes("error", "管理者メモは2000文字以内で入力してください");
      const rows = sheetReport.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] === reportId) {
          sheetReport.getRange(i + 1, 10).setValue(nextStatus);
          if (data.adminMemo !== undefined) sheetReport.getRange(i + 1, 11).setValue(safeSheetText(data.adminMemo, 2000));
          return createRes("success", "REPORT_UPDATED");
        }
      }
      return createRes("error", "通報が見つかりません");
    }

    if (mode === "getLatestIncomingMessage") {
      if (!sheetChat || sheetChat.getLastRow() <= 1) return createRes("success", null);
      const rows = getChatRows(sheetChat);
      const myEmail = data.email;
      const blockedPartners = getBlockedPartnerIds(sheetBlock, myEmail);

      for (let i = rows.length - 1; i >= 1; i--) {
        if (rows[i] && rows[i][1] === myEmail && rows[i][6] !== "unsent" && !blockedPartners.has(cleanCell(rows[i][0]))) {
          const senderEmail = rows[i][0] || "";
          const text = rows[i][2] || "";
          const rawDate = rows[i][3];
          const time = rawDate ? new Date(rawDate).getTime() : 0;

          const userRows = (sheetUser && sheetUser.getLastRow() > 0) ? sheetUser.getDataRange().getValues() : [];
          const userRow = findUserRow(userRows, senderEmail);
          const senderName = getUserDisplayName(userRow, senderEmail || "ユーザー");

          return createRes("success", {
            fromEmail: senderEmail,
            fromName: senderName,
            text: text,
            time: time
          });
        }
      }
      return createRes("success", null);
    }

    if (mode === "getUnreadCount") {
      if (!sheetChat || sheetChat.getLastRow() <= 1) return createRes("success", { unreadCount: 0 });
      const rows = getChatRows(sheetChat);
      const myEmail = data.email;
      const blockedPartners = getBlockedPartnerIds(sheetBlock, myEmail);
      let unreadCount = 0;

      for (let i = 1; i < rows.length; i++) {
        if (rows[i] && rows[i][1] === myEmail && rows[i][4] === "unread" && rows[i][6] !== "unsent" && !blockedPartners.has(cleanCell(rows[i][0]))) {
          unreadCount++;
        }
      }
      return createRes("success", { unreadCount: unreadCount });
    }

    if (mode === "getNotificationSummary") {
      const reactions = summarizeReactions(ss, cleanCell(data.email), sheetBlock, sheetUser);
      if (!sheetChat || sheetChat.getLastRow() <= 1) {
        return createRes("success", { unreadCount: 0, latestIncoming: null, reactions: reactions });
      }

      const rows = getChatRows(sheetChat);
      const myEmail = data.email;
      const blockedPartners = getBlockedPartnerIds(sheetBlock, myEmail);
      let unreadCount = 0;
      let latestIncoming = null;

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row[6] === "unsent" || blockedPartners.has(cleanCell(row[0]))) continue;

        if (row[1] === myEmail && row[4] === "unread") unreadCount++;

        if (row[1] === myEmail) {
          const time = row[3] ? new Date(row[3]).getTime() : 0;
          if (!latestIncoming || time >= latestIncoming.time) {
            latestIncoming = {
              fromEmail: row[0] || "",
              text: row[2] || "",
              time: time
            };
          }
        }
      }

      if (latestIncoming) {
        const userRows = (sheetUser && sheetUser.getLastRow() > 0) ? sheetUser.getDataRange().getValues() : [];
        const userRow = findUserRow(userRows, latestIncoming.fromEmail);
        latestIncoming.fromName = getUserDisplayName(userRow, latestIncoming.fromEmail || "ユーザー");
      }

      return createRes("success", {
        unreadCount: unreadCount,
        latestIncoming: latestIncoming,
        reactions: reactions
      });
    }

    if (mode === "markAsRead") {
      if (!sheetChat || sheetChat.getLastRow() <= 1) return createRes("success", "READ_MARKED");
      const rows = getChatRows(sheetChat);
      const myEmail = data.myEmail;
      const targetEmail = data.targetEmail;

      const unreadRanges = [];
      for (let i = 1; i < rows.length; i++) {
        if (rows[i] && rows[i][0] === targetEmail && rows[i][1] === myEmail && rows[i][4] === "unread") {
          unreadRanges.push(`E${i + 1}`);
        }
      }
      if (unreadRanges.length > 0) sheetChat.getRangeList(unreadRanges).setValue("read");
      return createRes("success", "READ_MARKED");
    }

    if (mode === "changePassword") {
      return changePassword(ss, sheetUser, data);
    }

    if (mode === "changeUserId") {
      return changeUserId(ss, sheetUser, data);
    }

    if (mode === "deleteAccount") {
      const email = cleanCell(data.email);
      if (email === ADMIN_USER_ID) return createRes("error", "管理者アカウントは削除できません");
      if (!sheetUser || sheetUser.getLastRow() <= 1) return createRes("error", "ユーザーが見つかりません");

      const deleteLock = LockService.getScriptLock();
      if (!deleteLock.tryLock(20000)) return createRes("error", "処理が混み合っています。少し待ってからもう一度お試しください");
      let userId = "";
      let attachments = [];
      let incomplete = false;
      try {
        const rows = sheetUser.getDataRange().getValues();
        const index = rows.findIndex((row, i) => i > 0 && (cleanCell(row[0]) === email || cleanCell(row[5]) === email));
        if (index < 1) return createRes("error", "対象ユーザーが見つかりませんでした");
        userId = cleanCell(rows[index][0]);
        if (userId === ADMIN_USER_ID) return createRes("error", "管理者アカウントは削除できません");
        // 最初にIDを使えなくする。このあとの削除が途中で失敗しても、別の人が同じIDを使うことはない
        retireUserId(ss, userId, "削除");
        sheetUser.deleteRow(index + 1);
        CacheService.getScriptCache().put("revoked-user-" + userId, "1", 21600);
        try {
          attachments = removeUserSheetData(ss, userId);
        } catch (error) {
          incomplete = true;
          console.error("削除したアカウントの記録を消せませんでした", error);
        }
      } finally {
        if (deleteLock.hasLock()) deleteLock.releaseLock();
      }

      if (deleteChatAttachmentUrls(attachments) < attachments.length) incomplete = true;
      try {
        deleteFirebaseUserData(userId);
      } catch (error) {
        incomplete = true;
        console.error("削除したアカウントのFirebaseの会話を消せませんでした", error);
      }
      if (incomplete) {
        // 管理者があとで確認できるように記録する
        getOrCreateSheet(ss, RETIRED_ID_SHEET, RETIRED_ID_HEADERS).appendRow([retiredIdKey(userId), new Date(), "一部のデータを消せませんでした（実行ログを確認）"]);
      }
      return createRes("success", "ACCOUNT_DELETED");
    }

    // ユーザID・パスワードを忘れたとき：登録したメールアドレスを入力すると、
    // そのアドレスで登録されているユーザIDと、パスワード再設定ページのURLをメールで送る。
    // （アドレスが登録されているかどうかは画面に出さない）
    if (mode === "forgotPassword" && cleanCell(data.email)) {
      const email = cleanCell(data.email).toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return createRes("error", "メールアドレスの形式が正しくありません");
      if (!claimCooldown("forgot-account-" + email, 60)) return createRes("success", "MAIL_SENT_IF_EXISTS");
      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("success", "MAIL_SENT_IF_EXISTS");
      const rows = sheetUser.getDataRange().getValues();
      let sent = 0;
      for (let i = 1; i < rows.length && sent < 5; i++) {
        if (cleanCell(rows[i][5]).toLowerCase() !== email) continue;
        const canonicalUserId = cleanCell(rows[i][0]);
        if (!canonicalUserId) continue;
        const token = generateResetToken();
        sheetUser.getRange(i + 1, 10).setValue(token);
        sheetUser.getRange(i + 1, 11).setValue(new Date().getTime() + (30 * 60 * 1000));
        const resetLink = `${SITE_URL}reset.html?id=${encodeURIComponent(canonicalUserId)}&token=${token}`;
        sendAccountRecoveryMail(cleanCell(rows[i][5]), canonicalUserId, resetLink);
        sent++;
      }
      return createRes("success", "MAIL_SENT_IF_EXISTS");
    }

    if (mode === "forgotPassword") {
      const userId = data.userId;
      if (!claimCooldown("forgot-password-" + normalizeUserId(userId), 60)) return createRes("success", "MAIL_SENT_IF_EXISTS");
      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("error", "ユーザーが見つかりません");
      const rows = sheetUser.getDataRange().getValues();

      const forgotRowIndex = findUserRowIndex(rows, userId);
      if (forgotRowIndex === -1) return createRes("success", "MAIL_SENT_IF_EXISTS");
      const userRowIndex = forgotRowIndex + 1;

      const row = rows[forgotRowIndex];
      // 入力された文字ではなく、シートに保存されている正式なIDを使う。
      // 大文字小文字が違う入力でも、再設定リンクが正しく開けるようにするため
      const canonicalUserId = cleanCell(row[0]);
      const email = row[5];
      if (!email) return createRes("success", "MAIL_SENT_IF_EXISTS");

      const token = generateResetToken();
      const expiry = new Date().getTime() + (30 * 60 * 1000);

      sheetUser.getRange(userRowIndex, 10).setValue(token);
      sheetUser.getRange(userRowIndex, 11).setValue(expiry);

      const resetLink = `${SITE_URL}reset.html?id=${encodeURIComponent(canonicalUserId)}&token=${token}`;

      sendPasswordResetMail(email, canonicalUserId, resetLink);

      return createRes("success", "MAIL_SENT_IF_EXISTS");
    }

    if (mode === "resetPassword") {
      const userId = data.userId;
      const token = data.token;
      const newPassword = data.newPassword;

      if (!sheetUser || sheetUser.getLastRow() === 0) return createRes("error", "無効なリンクです。");
      const rows = sheetUser.getDataRange().getValues();

      const resetRowIndex = findUserRowIndex(rows, userId);
      if (resetRowIndex === -1) return createRes("error", "無効なリンクです");
      const userRowIndex = resetRowIndex + 1;

      const savedToken = rows[userRowIndex - 1][9];
      const savedExpiry = rows[userRowIndex - 1][10];

      if (!savedToken || savedToken !== token) return createRes("error", "リンクが無効です。");
      if (!savedExpiry || new Date().getTime() > savedExpiry) return createRes("error", "リンクの有効期限が切れています。");
      const passwordError = validatePasswordPolicy(newPassword);
      if (passwordError) return createRes("error", passwordError);

      sheetUser.getRange(userRowIndex, 2).setValue(hashPassword(newPassword));
      ensureUserSessionColumn(sheetUser);
      sheetUser.getRange(userRowIndex, 13).setValue(Utilities.getUuid());
      sheetUser.getRange(userRowIndex, 10).setValue("");
      sheetUser.getRange(userRowIndex, 11).setValue("");

      return createRes("success", "PASSWORD_RESET");
    }

    return createRes("error", "未対応のモードです: " + mode);

  } catch (err) {
    console.error("GAS処理エラー", err);
    return createRes("error", "サーバー処理中にエラーが発生しました。時間をおいてもう一度お試しください");
  }
}

function getFaceDistance(currentLandmarks, registeredLandmarks) {
  if (!Array.isArray(currentLandmarks) || !Array.isArray(registeredLandmarks)) return null;
  const pointCount = Math.min(currentLandmarks.length, registeredLandmarks.length);
  if (pointCount < 400 || Math.abs(currentLandmarks.length - registeredLandmarks.length) > 10) return null;

  const current = normalizeFaceLandmarks(currentLandmarks);
  const registered = normalizeFaceLandmarks(registeredLandmarks);
  if (!current || !registered) return null;

  const distances = [];
  for (let i = 0; i < pointCount; i++) {
    const dx = current[i].x - registered[i].x;
    const dy = current[i].y - registered[i].y;
    const dz = (current[i].z - registered[i].z) * 0.5;
    distances.push(Math.sqrt(dx * dx + dy * dy + dz * dz));
  }

  distances.sort((a, b) => a - b);
  const trim = Math.floor(distances.length * 0.1);
  let totalDistance = 0;
  let usedPoints = 0;
  for (let i = trim; i < distances.length - trim; i++) {
    totalDistance += distances[i];
    usedPoints++;
  }

  return usedPoints ? totalDistance / usedPoints : null;
}

function normalizeFaceLandmarks(landmarks) {
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  if (!leftEye || !rightEye) return null;

  const values = [leftEye.x, leftEye.y, rightEye.x, rightEye.y];
  if (values.some(value => typeof value !== "number" || !isFinite(value))) return null;

  const centerX = (leftEye.x + rightEye.x) / 2;
  const centerY = (leftEye.y + rightEye.y) / 2;
  const centerZ = ((leftEye.z || 0) + (rightEye.z || 0)) / 2;
  const eyeX = rightEye.x - leftEye.x;
  const eyeY = rightEye.y - leftEye.y;
  const scale = Math.sqrt(eyeX * eyeX + eyeY * eyeY);
  if (!scale || !isFinite(scale)) return null;

  const angle = Math.atan2(eyeY, eyeX);
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const normalized = [];

  for (let i = 0; i < landmarks.length; i++) {
    const point = landmarks[i];
    if (!point || typeof point.x !== "number" || typeof point.y !== "number" || !isFinite(point.x) || !isFinite(point.y)) return null;

    const x = (point.x - centerX) / scale;
    const y = (point.y - centerY) / scale;
    const z = ((point.z || 0) - centerZ) / scale;
    normalized.push({
      x: x * cos - y * sin,
      y: x * sin + y * cos,
      z: z
    });
  }

  return normalized;
}

function medianNumber(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const sorted = values.slice().filter(value => typeof value === "number" && isFinite(value)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function normalizeAiStudyProfile(profile) {
  const source = profile && typeof profile === "object" ? profile : {};
  return {
    subject: cleanCell(source.subject).slice(0, 50) || "未指定",
    goal: cleanCell(source.goal).slice(0, 300) || "まだ決まっていない",
    challenge: cleanCell(source.challenge).slice(0, 300) || "特になし",
    minutes: cleanCell(source.minutes).slice(0, 30) || "未指定",
    preference: cleanCell(source.preference).slice(0, 100) || "未指定"
  };
}

function normalizeAiHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-8).map(item => ({
    role: item && item.role === "model" ? "model" : "user",
    text: cleanCell(item && item.text).slice(0, 1200)
  })).filter(item => item.text);
}

function getAiFeedbackProfile(aiSheet, userId) {
  const emptyProfile = { feedbackCount: 0, helpfulCount: 0, notHelpfulCount: 0, successfulTypes: [], adjustmentRequests: [], typeAdjustments: {} };
  if (!aiSheet || aiSheet.getLastRow() <= 1 || !userId) return emptyProfile;
  const cache = CacheService.getScriptCache();
  const cacheKey = "ai-feedback-" + userId.slice(0, 100);
  const cached = cache.get(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {
      cache.remove(cacheKey);
    }
  }

  const lastRow = aiSheet.getLastRow();
  const startRow = Math.max(2, lastRow - 499);
  const rows = aiSheet.getRange(startRow, 1, lastRow - startRow + 1, 14).getValues();
  const typeAdjustments = {};
  const adjustmentRequests = [];
  let helpfulCount = 0;
  let notHelpfulCount = 0;
  let feedbackCount = 0;

  for (let i = rows.length - 1; i >= 0 && feedbackCount < 30; i--) {
    const row = rows[i];
    if (cleanCell(row[2]) !== userId) continue;
    const rating = cleanCell(row[11]);
    if (rating !== "helpful" && rating !== "not_helpful") continue;
    const reason = cleanCell(row[12]);
    const recommendationType = cleanCell(row[13]);
    feedbackCount++;

    if (rating === "helpful") {
      helpfulCount++;
      if (recommendationType) typeAdjustments[recommendationType] = (typeAdjustments[recommendationType] || 0) + 1.5;
      continue;
    }

    notHelpfulCount++;
    if (reason === "難しすぎる" || reason === "too_difficult") adjustmentRequests.push("説明をやさしくし、一度に取り組む量を減らす");
    if (reason === "簡単すぎる" || reason === "too_easy") adjustmentRequests.push("説明を具体的にし、少し難しい実践課題も入れる");
    if (reason === "自分の状況に合わない" || reason === "not_matched") {
      adjustmentRequests.push("条件を決めつけず、本人の状況に合う複数案を示す");
      if (recommendationType) typeAdjustments[recommendationType] = (typeAdjustments[recommendationType] || 0) - 1;
    }
    if (reason === "別の方法を試したい" || reason === "another_method") {
      adjustmentRequests.push("過去に出した方法とは異なる学習方法を優先する");
      if (recommendationType) typeAdjustments[recommendationType] = (typeAdjustments[recommendationType] || 0) - 2;
    }
    if (!reason) adjustmentRequests.push("過去の提案を繰り返さず、別の具体案も示す");
  }

  Object.keys(typeAdjustments).forEach(type => {
    typeAdjustments[type] = Math.max(-3, Math.min(3, typeAdjustments[type]));
  });
  const successfulTypes = Object.keys(typeAdjustments).filter(type => typeAdjustments[type] > 0).sort((a, b) => typeAdjustments[b] - typeAdjustments[a]).slice(0, 3);
  const profile = {
    feedbackCount: feedbackCount,
    helpfulCount: helpfulCount,
    notHelpfulCount: notHelpfulCount,
    successfulTypes: successfulTypes,
    adjustmentRequests: Array.from(new Set(adjustmentRequests)).slice(0, 4),
    typeAdjustments: typeAdjustments
  };
  cache.put(cacheKey, JSON.stringify(profile), 300);
  return profile;
}

function buildStudyRecommendationProfile(profile, message, feedbackProfile) {
  const text = [profile.subject, profile.goal, profile.challenge, profile.preference, message].join(" ");
  const scores = {
    "短時間集中型": 0,
    "反復定着型": 0,
    "説明整理型": 0,
    "演習実践型": 0,
    "伴走計画型": 0
  };

  if (/続か|やる気|先延ばし|時間がない|集中できない/.test(text)) scores["短時間集中型"] += 3;
  if (/暗記|覚え|忘れ|記憶|用語/.test(text)) scores["反復定着型"] += 3;
  if (/理解|なぜ|説明|読解|意味|整理/.test(text)) scores["説明整理型"] += 3;
  if (/問題|計算|演習|実技|解けない|ミス/.test(text)) scores["演習実践型"] += 3;
  if (/計画|予定|一人|相談|誰か|一緒|管理/.test(text)) scores["伴走計画型"] += 3;

  if (/短|15分|25分|30分/.test(profile.minutes)) scores["短時間集中型"] += 2;
  if (/動画|図|見る|書いて/.test(profile.preference)) scores["説明整理型"] += 1;
  if (/聞く|話す|説明する/.test(profile.preference)) scores["説明整理型"] += 1;
  if (/問題|実践|手を動かす/.test(profile.preference)) scores["演習実践型"] += 1;
  if (/友達|一緒|相談/.test(profile.preference)) scores["伴走計画型"] += 1;

  const typeAdjustments = feedbackProfile && feedbackProfile.typeAdjustments ? feedbackProfile.typeAdjustments : {};
  Object.keys(scores).forEach(type => {
    scores[type] += Number(typeAdjustments[type]) || 0;
  });

  const label = Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0];
  const focusMap = {
    "短時間集中型": "短い時間で始めやすく、休憩を挟みながら継続する方法",
    "反復定着型": "思い出す回数を増やし、忘れる前に復習する方法",
    "説明整理型": "自分の言葉で説明し、理解の抜けを見つける方法",
    "演習実践型": "問題を解いて、間違いから次の学習内容を決める方法",
    "伴走計画型": "小さな予定と振り返りを決め、誰かと進捗を共有する方法"
  };
  return { label: label, focus: focusMap[label], scores: scores, feedbackApplied: Boolean(feedbackProfile && feedbackProfile.feedbackCount) };
}

function getAiDailyUsage(aiSheet, userId) {
  if (!aiSheet || aiSheet.getLastRow() <= 1) return 0;
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const rows = aiSheet.getDataRange().getValues();
  return rows.slice(1).filter(row => {
    if (cleanCell(row[2]) !== userId || !row[0]) return false;
    try {
      return Utilities.formatDate(new Date(row[0]), Session.getScriptTimeZone(), "yyyy-MM-dd") === today;
    } catch (e) {
      return false;
    }
  }).length;
}

function findAiRequest(aiSheet, userId, requestId) {
  if (!aiSheet || aiSheet.getLastRow() <= 1 || !requestId) return null;
  const rows = aiSheet.getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    const row = rows[i];
    if (cleanCell(row[2]) !== userId || cleanCell(row[16]) !== requestId) continue;
    const stage = Number(row[15]) || 1;
    return {
      responseId: cleanCell(row[1]),
      reply: cleanCell(row[10]),
      analysis: { label: cleanCell(row[13]) },
      stage: stage,
      completed: stage >= 2,
      pending: false
    };
  }
  return null;
}

function getAiSessionUsage(aiSheet, userId, sessionId) {
  if (!aiSheet || aiSheet.getLastRow() <= 1 || !sessionId) return 0;
  const rows = aiSheet.getDataRange().getValues();
  return rows.slice(1).filter(row => cleanCell(row[2]) === userId && cleanCell(row[3]) === sessionId).length;
}

function callGeminiStudyAdvisor(apiKey, profile, analysis, history, message, stage, feedbackProfile) {
  const systemInstruction = [
    "あなたは高校生向けの勉強相談アドバイザーです。回答は日本語で、親しみやすく具体的にしてください。",
    "医療・心理・進路の断定をせず、必要なら先生や保護者など信頼できる大人への相談を勧めてください。",
    "相談者を責めず、今日から実行できる小さな行動に落とし込んでください。",
    "過去の回答評価がある場合は調整方針を優先し、同じ不満が繰り返されない回答にしてください。",
    // サイト側で Markdown（見出し・太字・箇条書き）と LaTeX の数式を整えて表示するので、書き方をそろえてもらう
    "書式は、見出しは「### 」、強調は「**」、箇条書きは「- 」だけを使ってください。表やHTMLは使わないでください。",
    "数式・計算式・単位を含む量は必ずLaTeXで書き、文中の式は $...$、独立した式は1行に $$...$$ で囲んでください。単位は \\text{} を使い、数値との間に \\, を入れてください（例: $F = ma$、$m = 2.0\\,\\text{kg}$、$a = 3.0\\,\\text{m/s}^2$）。",
    "計算問題を出すときは、問題文・与えられた値・求めるものを分けて書き、解答と途中式は相談者が求めたときだけ、式を1行ずつ $$...$$ で示してください。",
    stage === 1
      ? "今回は最終提案をまだ出さず、相談者の状況を短く整理して、追加質問を1つだけしてください。"
      : "今回は相談を完結させてください。「状況の整理」「おすすめの勉強法」「今日やること」「続ける工夫」を含め、最後に質問は書かないでください。"
  ].join("\n");

  const context = [
    "相談者の情報:", JSON.stringify(profile),
    "自作推薦ロジックの分析:", JSON.stringify(analysis),
    "過去の回答評価から得た調整方針:", JSON.stringify(feedbackProfile || {}),
    "今回の相談:", message,
    "直近の会話:", JSON.stringify(history)
  ].join("\n");

  const payload = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: context }] }],
    generationConfig: { maxOutputTokens: 900, responseMimeType: "text/plain" }
  };
  lastGeminiError = { code: 0, reason: "" };
  // Gemini が混み合っている（5xx）ときは、少し待って同じモデルでやり直し、それでもだめなら代わりのモデルで回答を作る。
  // 代わりのモデルはスクリプトプロパティ GEMINI_FALLBACK_MODEL で変えられる
  const fallbackModel = cleanCell(PropertiesService.getScriptProperties().getProperty("GEMINI_FALLBACK_MODEL")) || "gemini-flash-lite-latest";
  const models = [GEMINI_MODEL].concat(fallbackModel && fallbackModel !== GEMINI_MODEL ? [fallbackModel] : []);
  for (let m = 0; m < models.length; m++) {
    const model = models[m];
    const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent";
    payload.generationConfig.maxOutputTokens = 900;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = UrlFetchApp.fetch(url, {
          method: "post",
          contentType: "application/json",
          headers: { "x-goog-api-key": apiKey },
          payload: JSON.stringify(payload),
          muteHttpExceptions: true
        });
        const code = response.getResponseCode();
        if (code < 200 || code >= 300) {
          lastGeminiError = { code: code, reason: String(response.getContentText()).slice(0, 500), model: model };
          console.error("Gemini呼び出し失敗", model, code, lastGeminiError.reason);
          if (code >= 500 && attempt === 0) { Utilities.sleep(1500); continue; } // 混雑：少し待って同じモデルでもう1回
          if (code >= 500 || code === 404) break; // 混雑が続く・モデルが使えない：代わりのモデルへ
          return ""; // 上限（429）やAPIキーの問題は、モデルを変えても直らない
        }
        const data = JSON.parse(response.getContentText());
        const candidate = data.candidates && data.candidates[0];
        const parts = candidate && candidate.content && candidate.content.parts;
        const text = Array.isArray(parts) ? parts.map(part => cleanCell(part.text)).join("\n").trim() : "";
        if (text) { lastGeminiModelUsed = model; return text; }
        const finishReason = (candidate && candidate.finishReason) || (data.promptFeedback && data.promptFeedback.blockReason) || "EMPTY";
        lastGeminiError = { code: code, reason: finishReason, model: model };
        console.error("Gemini回答が空", model, finishReason);
        // 考える処理に出力枠を使い切って本文が空になったときは、枠を広げてやり直す
        if (finishReason === "MAX_TOKENS" && attempt === 0) { payload.generationConfig.maxOutputTokens = 4096; continue; }
        return "";
      } catch (error) {
        lastGeminiError = { code: -1, reason: String(error && error.message || error).slice(0, 300), model: model };
        console.error("Gemini呼び出しで例外", model, lastGeminiError.reason);
        if (attempt === 0) { Utilities.sleep(1000); continue; }
        break;
      }
    }
  }
  return "";
}

let lastGeminiError = { code: 0, reason: "" };
let lastGeminiModelUsed = "";

// Gemini が回答できなかった理由を、利用者に伝わる言葉にする（詳しい原因は Apps Script の「実行数」のログに残る）
function describeGeminiFailure() {
  const e = lastGeminiError || {};
  if (e.code === 429) return "AIの利用回数の上限（APIの無料枠など）に達しているため、今は回答できません。時間をおいてお試しください";
  if (e.code === 401 || e.code === 403) return "AIのAPIキーが使えない状態です。管理者にAPIキーの設定を確認してもらってください";
  if (e.code === 400 || e.code === 404) return "AIの設定（モデル名など）に問題があるため回答できませんでした。管理者に連絡してください";
  if (e.code >= 500) return "AIのサーバーが混み合っています。しばらくしてから再度お試しください";
  if (/SAFETY|BLOCK|PROHIBITED/.test(String(e.reason))) return "内容の都合でAIが回答できませんでした。言い方を変えて相談してください";
  return "AIから回答を受け取れませんでした。しばらくしてから再度お試しください";
}

// ===== 学校行事の補助関数 =====
const SCHOOL_EVENT_HEADERS = ["ID", "開始日", "終了日", "行事名", "種類", "メモ", "登録日時", "登録者"];
const SCHOOL_EVENT_TYPES = ["event", "exam", "license", "holiday", "closed"];
const SCHOOL_EVENT_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const SCHOOL_EVENT_FILE_MAX_BYTES = 15 * 1024 * 1024;
const SCHOOL_EVENT_CACHE_KEY = "school-events-v1";

const SCHOOL_CALENDAR_SOURCE = "calendar";
const SCHOOL_CALENDAR_DEFAULT_ID = "fcs.ed.jp_ngcir7nepv11vlov40421qi0ck@group.calendar.google.com";
const JM_MANUAL_POINTS = [30, 20, 12, 7, 4, 2, 1];

// JM計算の資格データを検証する（形が正しくなければ null）
function sanitizeJmEntries(raw) {
  if (!Array.isArray(raw) || raw.length > 300) return null;
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const e = raw[i];
    if (!e || typeof e !== "object") return null;
    if (e.manual) {
      const name = cleanCell(e.name).replace(/[\u0000-\u001F\u007F]/g, " ").slice(0, 60);
      const pts = Number(e.pts);
      if (!name || JM_MANUAL_POINTS.indexOf(pts) < 0) return null;
      out.push({ manual: true, name: name, pts: pts });
    } else {
      const key = cleanCell(e.key).slice(0, 150);
      const grade = Number(e.grade);
      if (!key || !Number.isInteger(grade) || grade < 0 || grade > 20) return null;
      out.push({ key: key, grade: grade });
    }
  }
  return out;
}

// ===== Googleカレンダー（学校HPカレンダー）からの自動取り込み =====
function getSchoolCalendarId() {
  return cleanCell(PropertiesService.getScriptProperties().getProperty("SCHOOL_CALENDAR_ID")) || SCHOOL_CALENDAR_DEFAULT_ID;
}

function getSchoolCalendarStatus() {
  const props = PropertiesService.getScriptProperties();
  let last = null;
  try { last = JSON.parse(props.getProperty("SCHOOL_CALENDAR_LAST_SYNC") || "null"); } catch (e) { last = null; }
  // トリガーを見る権限（script.scriptapp）がなくても、取り込み状況だけは返せるようにする
  let hasTrigger = false;
  try { hasTrigger = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "syncSchoolEventsFromCalendar"); } catch (e) { hasTrigger = false; }
  return { calendarId: getSchoolCalendarId(), last: last, autoSync: hasTrigger };
}

// Apps Script のエディタで一度だけ実行すると、6時間ごとの自動取り込みが始まる
function setupSchoolCalendarSync() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "syncSchoolEventsFromCalendar")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("syncSchoolEventsFromCalendar").timeBased().everyHours(6).create();
  return syncSchoolEventsFromCalendar();
}

// 学校行事シートを、keep で残す行＋追加する行に書き直す。消した行数を返す
function rewriteSchoolEventRows(keep, additions) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getSchoolEventSheet(ss);
  const width = SCHOOL_EVENT_HEADERS.length;
  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, width).getValues() : [];
  const kept = rows.filter(keep).map(row => row.map((cell, i) => (i === 1 || i === 2) ? normalizeSchoolEventDate(cell) : cell));
  const next = kept.concat(additions);
  if (rows.length) sheet.getRange(2, 1, rows.length, width).clearContent();
  if (next.length) sheet.getRange(2, 1, next.length, width).setValues(next);
  CacheService.getScriptCache().remove(SCHOOL_EVENT_CACHE_KEY);
  return rows.length - kept.length;
}

function syncSchoolEventsFromCalendar() {
  const props = PropertiesService.getScriptProperties();
  const record = result => {
    try { props.setProperty("SCHOOL_CALENDAR_LAST_SYNC", JSON.stringify(Object.assign({ at: Date.now() }, result))); } catch (e) { /* 記録できなくても取り込みは続ける */ }
    return result;
  };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { error: "ほかの更新を処理中です。少し待ってからお試しください" };
  try {
    const url = "https://calendar.google.com/calendar/ical/" + encodeURIComponent(getSchoolCalendarId()) + "/public/basic.ics";
    const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    if (response.getResponseCode() !== 200) return record({ error: "Googleカレンダーを取得できませんでした（HTTP " + response.getResponseCode() + "）。カレンダーが一般公開されているか確認してください" });
    const startYear = inferSchoolYearStart();
    const from = startYear + "-04-01";
    const to = (startYear + 2) + "-03-31"; // 今年度と来年度
    const events = parseSchoolCalendarIcs(response.getContentText()).filter(e => (e.endDate || e.date) >= from && e.date <= to);
    const now = new Date();
    const additions = events.map((e, i) => ["cal:" + e.uid + ":" + i, e.date, e.endDate, safeSheetText(e.title, 100), e.type, "", now, SCHOOL_CALENDAR_SOURCE]);
    const removed = rewriteSchoolEventRows(row => cleanCell(row[7]) !== SCHOOL_CALENDAR_SOURCE, additions);
    return record({ imported: additions.length, removed: removed, from: from, to: to });
  } catch (error) {
    return record({ error: "Googleカレンダーの取り込み中にエラーが発生しました" });
  } finally {
    lock.releaseLock();
  }
}

// iCal（.ics）の終日予定を学校行事の形に変換する
function parseSchoolCalendarIcs(text) {
  const unfolded = String(text).replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1);
  const unescape = v => v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
  const toDateKey = value => {
    const m = String(value).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
    if (!m) return "";
    if (m[4] && m[7]) {
      const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
      return Utilities.formatDate(d, "Asia/Tokyo", "yyyy-MM-dd");
    }
    return m[1] + "-" + m[2] + "-" + m[3];
  };
  const addDays = (key, days) => {
    const p = key.split("-").map(Number);
    const d = new Date(p[0], p[1] - 1, p[2] + days);
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  };
  const out = [];
  blocks.forEach(block => {
    const body = block.split("END:VEVENT")[0];
    const field = name => {
      const m = body.match(new RegExp("(?:^|\\n)" + name + "(;[^:\\n]*)?:([^\\n]*)"));
      return m ? { params: m[1] || "", value: m[2].replace(/\r$/, "") } : null;
    };
    const status = field("STATUS");
    if (status && /CANCELLED/i.test(status.value)) return;
    const start = field("DTSTART");
    const summary = field("SUMMARY");
    if (!start || !summary) return;
    const date = toDateKey(start.value);
    if (!date) return;
    const end = field("DTEND");
    let endDate = "";
    if (end) {
      const endKey = toDateKey(end.value);
      // 終日予定の DTEND は「翌日」を指すので1日戻す
      const last = /VALUE=DATE/.test(end.params) || /^\d{8}$/.test(end.value.trim()) ? addDays(endKey, -1) : endKey;
      if (last > date) endDate = last;
    }
    const uid = (field("UID") || { value: "" }).value.replace(/[^A-Za-z0-9@._-]/g, "").slice(0, 80);
    // 1つの予定に「、」区切りで複数の行事が書かれていることがあるので分ける
    unescape(summary.value).split(/、/).map(t => t.trim()).filter(Boolean).forEach(rawTitle => {
      // 半角カナ（ｲﾝﾀｰﾝｼｯﾌﾟ など）だけ全角に直す。括弧や数字の書き方はそのまま残す
      const title = rawTitle.replace(/[《》]/g, "").replace(/[\uFF61-\uFF9F]+/g, kana => kana.normalize("NFKC")).slice(0, 100);
      let itemEnd = endDate;
      if (!itemEnd) itemEnd = inferEndDateFromTitle(date, rawTitle);
      out.push({ uid: uid || "noid", date: date, endDate: itemEnd, title: title, type: classifySchoolEventTitle(rawTitle) });
    });
  });
  out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return out;
}

// 「(～20日)」「（～5/20）」「(K1～24日)」のような書き方から終了日を読む
function inferEndDateFromTitle(date, title) {
  const m = String(title).normalize("NFKC").match(/~\s*(?:(\d{1,2})\/)?(\d{1,2})日?\s*\)/);
  if (!m) return "";
  const p = date.split("-").map(Number);
  let year = p[0], month = m[1] ? Number(m[1]) : p[1];
  const day = Number(m[2]);
  if (!m[1] && day < p[2]) month += 1;
  if (m[1] && month < p[1]) year += 1;
  const d = new Date(year, month - 1, day);
  const key = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  const span = (d.getTime() - new Date(p[0], p[1] - 1, p[2]).getTime()) / 86400000;
  return key > date && span <= 60 ? key : "";
}

function classifySchoolEventTitle(title) {
  const t = String(title);
  if (/閉庁日/.test(t)) return "closed";
  if (/《.*》|祝日|振替休日|国民の休日|元日|代休|生徒休業日|(記念|みどり|こども|海|山|敬老|秋分|春分|スポーツ|文化|勤労感謝|成人|天皇誕生|昭和|憲法記念)の日/.test(t)) return "holiday";
  if (/考査/.test(t)) return "exam";
  if (/検定|試験|講習|資格|テスト/.test(t)) return "license";
  return "event";
}

function getSchoolEventSheet(ss) {
  const sheet = getOrCreateSheet(ss, "学校行事", SCHOOL_EVENT_HEADERS);
  // 日付が自動で日付型に変わらないよう、開始日・終了日の列は文字列として扱う
  sheet.getRange("B:C").setNumberFormat("@");
  return sheet;
}

function readSchoolEvents(ss) {
  const cache = CacheService.getScriptCache();
  const cached = cache.get(SCHOOL_EVENT_CACHE_KEY);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) { cache.remove(SCHOOL_EVENT_CACHE_KEY); }
  }
  const sheet = ss.getSheetByName("学校行事");
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, SCHOOL_EVENT_HEADERS.length).getValues();
  const events = rows.map(row => ({
    id: cleanCell(row[0]),
    date: normalizeSchoolEventDate(row[1]),
    endDate: normalizeSchoolEventDate(row[2]),
    title: cleanCell(row[3]),
    type: SCHOOL_EVENT_TYPES.indexOf(cleanCell(row[4])) >= 0 ? cleanCell(row[4]) : "event",
    note: cleanCell(row[5]),
    source: cleanCell(row[7]) === SCHOOL_CALENDAR_SOURCE ? SCHOOL_CALENDAR_SOURCE : "admin"
  })).filter(event => event.id && event.date && event.title);
  events.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  try {
    const text = JSON.stringify(events);
    if (text.length < 90000) cache.put(SCHOOL_EVENT_CACHE_KEY, text, 600);
  } catch (e) { /* キャッシュできなくても表示は続ける */ }
  return events;
}

function normalizeSchoolEventDate(value) {
  if (value instanceof Date && !isNaN(value.getTime())) return Utilities.formatDate(value, "Asia/Tokyo", "yyyy-MM-dd");
  const text = cleanCell(value).replace(/^'/, "").replace(/\//g, "-");
  const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return "";
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return "";
  return year + "-" + ("0" + month).slice(-2) + "-" + ("0" + day).slice(-2);
}

function schoolEventDateValue(key) {
  const parts = String(key).split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]).getTime();
}

function sanitizeSchoolEvent(raw) {
  if (!raw || typeof raw !== "object") return null;
  const date = normalizeSchoolEventDate(raw.date);
  let endDate = normalizeSchoolEventDate(raw.endDate);
  const title = cleanCell(raw.title).replace(/[\u0000-\u001F\u007F]/g, " ").slice(0, 100);
  if (!date || !title) return null;
  if (endDate && endDate <= date) endDate = "";
  const type = SCHOOL_EVENT_TYPES.indexOf(cleanCell(raw.type)) >= 0 ? cleanCell(raw.type) : "event";
  return { date: date, endDate: endDate, title: title, type: type, note: cleanCell(raw.note).slice(0, 200) };
}

function inferSchoolYearStart() {
  const now = new Date();
  const month = Number(Utilities.formatDate(now, "Asia/Tokyo", "M"));
  const year = Number(Utilities.formatDate(now, "Asia/Tokyo", "yyyy"));
  return month >= 4 ? year : year - 1;
}

// 予定表のPDF・写真から行事を読み取る。保存はせず、管理者が確認してから保存する
function extractSchoolEventsWithGemini(apiKey, mimeType, fileBase64, startYear) {
  const instruction = [
    "あなたは日本の高校の年間行事予定表を読み取るアシスタントです。",
    "画像またはPDFに書かれた行事を、日付ごとにすべて抜き出してください。",
    "年度は" + startYear + "年4月から" + (startYear + 1) + "年3月までです。1月〜3月は" + (startYear + 1) + "年として扱ってください。",
    "年間行事表は、横に月（4月・5月…3月）の列が並び、縦に日付（1〜31）の行が並ぶ表であることが多いです。各月の列は「曜」と「行事」の2列に分かれています。",
    "行事がどの月の列にあるかを、列の見出しの月で必ず確かめてください。隣の月の列と取り違えないでください。",
    "各行事について、表に書かれている曜日（日・月・火・水・木・金・土）を weekday に1文字で入れてください。",
    "曜日だけの空欄は行事ではありません。行事名は表記どおりに書き、推測で作らないでください。",
    "同じ日に複数の行事があるときは別々の項目にしてください。",
    "「（～5/20）」「(～13日)」のように表の中に終了日がはっきり書かれているときだけ endDate に終了日を入れてください。それ以外はすべて endDate を空文字にしてください。今日の日付を入れてはいけません。",
    "type は次から選びます: 祝日・休日は holiday、中間考査・期末考査・学年末考査は exam、資格試験・検定・講習は license、閉庁日は closed、それ以外は event。",
    "《》で囲まれた祝日名は《》を外して書いてください。"
  ].join("\n");
  const payload = {
    contents: [{ role: "user", parts: [
      { inline_data: { mime_type: mimeType, data: fileBase64 } },
      { text: instruction }
    ] }],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 32768,
      responseMimeType: "application/json",
      responseSchema: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            date: { type: "STRING", description: "YYYY-MM-DD" },
            endDate: { type: "STRING", description: "表に終了日が書かれているときだけ YYYY-MM-DD。それ以外は空文字" },
            weekday: { type: "STRING", description: "表に書かれている曜日（日月火水木金土のどれか1文字）" },
            title: { type: "STRING" },
            type: { type: "STRING", enum: SCHOOL_EVENT_TYPES }
          },
          required: ["date", "title", "type"]
        }
      }
    }
  };
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(GEMINI_MODEL) + ":generateContent";
  try {
    const response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: { "x-goog-api-key": apiKey },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
      return { error: "AIでの読み取りに失敗しました（HTTP " + response.getResponseCode() + "）。ファイルを小さくするか、時間をおいてお試しください" };
    }
    const body = JSON.parse(response.getContentText());
    const parts = body.candidates && body.candidates[0] && body.candidates[0].content && body.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map(part => part.text || "").join("") : "";
    let list;
    try { list = JSON.parse(text); } catch (e) { return { error: "読み取り結果を解析できませんでした。もう一度お試しください" }; }
    if (!Array.isArray(list)) return { error: "行事を読み取れませんでした" };
    const events = list.map(raw => {
      const event = sanitizeSchoolEvent(raw);
      if (!event) return null;
      // 終了日が開始日から60日以上先なら、読み取りの誤りとみなして期間をつけない
      if (event.endDate && (schoolEventDateValue(event.endDate) - schoolEventDateValue(event.date)) / 86400000 > 60) event.endDate = "";
      // 表の曜日と日付の曜日が合わない行は、月や日を読み違えている可能性が高いので印をつける
      const weekday = cleanCell(raw.weekday).charAt(0);
      if (weekday && "日月火水木金土".indexOf(weekday) >= 0) {
        const actual = "日月火水木金土".charAt(new Date(schoolEventDateValue(event.date)).getDay());
        if (actual !== weekday) event.weekdayMismatch = true;
      }
      return event;
    }).filter(Boolean).slice(0, 600);
    if (!events.length) return { error: "行事を読み取れませんでした。予定表がはっきり写ったファイルを選んでください" };
    events.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    return { events: events };
  } catch (error) {
    return { error: "AIでの読み取り中にエラーが発生しました。時間をおいてお試しください" };
  }
}

// 「共通教科・その他」を選べるのは先生と管理者だけ
function isValidDepartment(grade, dept) {
  return SCHOOL_DEPARTMENTS.includes(dept) || ((grade === TEACHER_GRADE || grade === ADMIN_GRADE) && dept === TEACHER_ONLY_DEPARTMENT);
}

// 画面に出す区分。管理者はシートの値に関係なく「管理者」にする
function displayGrade(userId, savedGrade) {
  return cleanCell(userId) === ADMIN_USER_ID ? ADMIN_GRADE : cleanCell(savedGrade);
}

// 管理者のふりを防ぐため、ほかの人の表示名に「管理者」は使えない（全角・半角の空白をはさんでも同じ扱い）
function isReservedDisplayName(userId, name) {
  return cleanCell(userId) !== ADMIN_USER_ID && String(name || "").normalize("NFKC").replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, "").includes(ADMIN_GRADE);
}
const RESERVED_NAME_MESSAGE = "表示名に「管理者」は使えません";

function createRes(status, msg) {
  return ContentService.createTextOutput(JSON.stringify({ status: status, message: msg }))
    .setMimeType(ContentService.MimeType.JSON);
}

function cleanCell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  return text === "undefined" || text === "null" ? "" : text;
}

function claimCooldown(key, seconds) {
  const cache = CacheService.getScriptCache();
  const cacheKey = String(key || "").slice(0, 240);
  if (!cacheKey || cache.get(cacheKey)) return false;
  cache.put(cacheKey, "1", Math.max(1, Number(seconds) || 1));
  return true;
}

function getAttemptCount(key) {
  return Number(CacheService.getScriptCache().get(String(key || "").slice(0, 240)) || 0);
}

function recordAttemptFailure(key, currentCount, seconds) {
  const cacheKey = String(key || "").slice(0, 240);
  if (!cacheKey) return;
  CacheService.getScriptCache().put(cacheKey, String((Number(currentCount) || 0) + 1), Math.max(1, Number(seconds) || 600));
}

function clearAttemptFailures(key) {
  const cacheKey = String(key || "").slice(0, 240);
  if (cacheKey) CacheService.getScriptCache().remove(cacheKey);
}

// ===== ユーザーIDの決まり =====
// 使える文字は英数字・アンダースコア・ハイフンだけ。大文字と小文字は区別しない。
// この制限は「新しく作るID」だけに適用する。
// 過去に日本語などで登録した人がログインできなくなるのを避けるため、既存IDの照合には使わない。
const USER_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const USER_ID_MIN_LENGTH = 3;
const USER_ID_MAX_LENGTH = 64;
const USER_ID_RULE_MESSAGE = "ユーザーIDは半角の英数字・アンダースコア（_）・ハイフン（-）で、"
  + USER_ID_MIN_LENGTH + "文字以上" + USER_ID_MAX_LENGTH + "文字以内にしてください";

// 新しく作るユーザーIDが決まりに合っているか調べる
function isAllowedNewUserId(value) {
  const text = cleanCell(value);
  if (text.length < USER_ID_MIN_LENGTH || text.length > USER_ID_MAX_LENGTH) return false;
  return USER_ID_PATTERN.test(text);
}

// 大文字小文字をそろえた形。重複チェックと照合に使う
function normalizeUserId(value) {
  return cleanCell(value).toLowerCase();
}

// シートからユーザーの行を探す（0起点の行番号。見つからなければ -1）。
// まず完全一致で探し、見つからなければ大文字小文字を無視して探す。
// 大文字小文字違いの候補が2つ以上あるときは、どれが本人か決められないので
// 「見つからない」として扱う。別人のアカウントにログインさせないため。
function findUserRowIndex(rows, inputUserId) {
  const target = cleanCell(inputUserId);
  if (!target) return -1;
  for (let i = 1; i < rows.length; i++) {
    if (cleanCell(rows[i][0]) === target) return i;
  }
  const lowered = target.toLowerCase();
  let found = -1;
  for (let i = 1; i < rows.length; i++) {
    if (normalizeUserId(rows[i][0]) === lowered) {
      if (found !== -1) return -1;
      found = i;
    }
  }
  return found;
}

function isSafeIdentifier(value) {
  const text = cleanCell(value);
  return Boolean(text && text.length <= 64 && !/^[=+\-@]/.test(text) && !/[\u0000-\u001F\u007F]/.test(text));
}

// 「<」「>」はHTMLのタグに化けて悪さをする文字なので、利用者が入力した文章に来たら「*」に変える。
// 画面側でも文字として表示しているが、保存や通知の前にここで無害にしておく
function maskUnsafeChars(value) {
  return String(value === null || value === undefined ? "" : value).replace(/[<>]/g, "*");
}

// シートに保存する文字。keepSymbols を true にすると「<」「>」はそのまま（AIの返答など、利用者の入力ではないもの）
function safeSheetText(value, maxLength, keepSymbols) {
  let text = cleanCell(value);
  if (!keepSymbols) text = maskUnsafeChars(text);
  if (Number(maxLength) > 0) text = text.slice(0, Number(maxLength));
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return text;
}

function findUserRow(rows, identifier) {
  const key = cleanCell(identifier);
  if (!key) return null;
  return rows.find(row => cleanCell(row[0]) === key || cleanCell(row[5]) === key) || null;
}

// 募集に表示する名前・学年・学科は、投稿した時点ではなく今のプロフィールを使う。
// プロフィールが見つからない項目は、投稿に保存した値を使う
function currentRecruitAuthor(userRow, recruitRow) {
  const userId = cleanCell(recruitRow[5]);
  return {
    name: (userRow && cleanCell(userRow[2])) || recruitRow[0],
    grade: userId === ADMIN_USER_ID ? ADMIN_GRADE : (userRow && displayGrade(userRow[0], userRow[13])) || recruitRow[1],
    dept: (userRow && cleanCell(userRow[14])) || recruitRow[2]
  };
}

function getUserDisplayName(userRow, fallback) {
  const name = userRow ? cleanCell(userRow[2]) : "";
  return name || cleanCell(fallback) || "ユーザー";
}

function isValidFaceFeatures(value) {
  if (!value || typeof value !== "string" || value.length > 49000) return false;
  try {
    const points = JSON.parse(value);
    return Array.isArray(points) && points.length >= 400 && points.every(point =>
      point && typeof point.x === "number" && typeof point.y === "number" && typeof point.z === "number" &&
      isFinite(point.x) && isFinite(point.y) && isFinite(point.z)
    );
  } catch (e) {
    return false;
  }
}

// 他のユーザーに見せてよいプロフィール画像（未設定・初期アイコン・形式がおかしいものは空）
function getPublicProfileImage(userRow) {
  const source = userRow ? cleanCell(userRow[4]) : "";
  if (!source || source.indexOf("avatar-default") >= 0) return "";
  return isSafeProfileImage(source) ? source : "";
}

function isSafeProfileImage(value) {
  const source = cleanCell(value);
  if (!source || source.length > 49000) return false;
  if (/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?(?:[/?#]|$)/i.test(source)) return true;
  return /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(source);
}

function getAdminTokenSecret() {
  const properties = PropertiesService.getScriptProperties();
  let secret = properties.getProperty("ADMIN_TOKEN_SECRET");
  if (!secret) {
    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      secret = properties.getProperty("ADMIN_TOKEN_SECRET");
      if (!secret) {
        secret = Utilities.getUuid() + Utilities.getUuid();
        properties.setProperty("ADMIN_TOKEN_SECRET", secret);
      }
    } finally {
      if (lock.hasLock()) lock.releaseLock();
    }
  }
  return secret;
}

function getRequestActorId(mode, data) {
  const actorFields = {
    heartbeat: "userId",
    refreshAdminToken: "userId",
    firebaseCustomToken: "userId",
    registerAndroidDevice: "userId",
    unregisterAndroidDevice: "userId",
    getPushConfig: "userId",
    registerWebPush: "userId",
    unregisterWebPush: "userId",
    recordUsageLog: "userId",
    recordUsageLogs: "userId",
    createLineLinkCode: "userId",
    unlinkLineAccount: "userId",
    getUserProfile: data.userId ? "userId" : "email",
    getUserProfiles: "userId",
    aiStudyChat: "userId",
    aiStudyFeedback: "userId",
    updateProfile: "email",
    updateFaceFeatures: "email",
    getRecruitments: "email",
    postRecruitment: "email",
    deleteRecruitment: "email",
    sendMessage: "from",
    sendReaction: "from",
    getReactions: "email",
    markReactionsRead: "email",
    getAnnouncements: "userId",
    changeUserId: "userId",
    changePassword: "userId",
    markAnnouncementsRead: "userId",
    notifyFirebaseMessage: "from",
    getMessages: "user1",
    unsendMessage: "userId",
    deleteChatHistory: "userId",
    getChatPartners: "email",
    blockUser: "blockerId",
    unblockUser: "blockerId",
    getBlockedUsers: "blockerId",
    reportContent: "reporterId",
    getLatestIncomingMessage: "email",
    getUnreadCount: "email",
    getNotificationSummary: "email",
    getSchoolEvents: "userId",
    getMemo: "userId",
    saveMemo: "userId",
    getJmEntries: "userId",
    saveJmEntries: "userId",
    markAsRead: "myEmail",
    deleteAccount: "email"
  };
  const field = actorFields[mode];
  return field ? cleanCell(data && data[field]) : "";
}

function createFirebaseCustomToken(userId) {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty("FIREBASE_SERVICE_ACCOUNT_JSON");
    if (!raw) return "";

    const account = JSON.parse(raw);
    const clientEmail = cleanCell(account.client_email);
    const privateKey = cleanCell(account.private_key).replace(/\\n/g, "\n");
    if (!clientEmail || !privateKey || !cleanCell(account.project_id)) return "";

    const now = Math.floor(Date.now() / 1000);
    const header = { alg: "RS256", typ: "JWT" };
    const payload = {
      iss: clientEmail,
      sub: clientEmail,
      aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
      iat: now,
      exp: now + 3600,
      uid: firebaseUserUid(userId),
      claims: { userId: cleanCell(userId).slice(0, 64) }
    };

    const encodedHeader = base64UrlEncode(JSON.stringify(header));
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const signingInput = encodedHeader + "." + encodedPayload;
    const signature = Utilities.computeRsaSha256Signature(signingInput, privateKey);
    return signingInput + "." + Utilities.base64EncodeWebSafe(signature).replace(/=+$/g, "");
  } catch (error) {
    console.error("Firebaseカスタムトークン発行失敗", error);
    return "";
  }
}

function firebaseUserUid(userId) {
  return "u_" + base64UrlEncode(cleanCell(userId));
}

function clearFirebaseChatData() {
  const account = getFcmServiceAccount();
  if (!account) throw new Error("Firebaseサービスアカウント設定がありません");

  const accessToken = getFirebaseDatabaseAccessToken(account);
  if (!accessToken) throw new Error("Firebase Realtime Databaseのアクセストークンを取得できません");

  const endpoint = FIREBASE_DATABASE_URL.replace(/\/+$/, "") + "/.json";
  const response = UrlFetchApp.fetch(endpoint, {
    method: "patch",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + accessToken },
    payload: JSON.stringify({ chats: null, inbox: null, hidden: null }),
    muteHttpExceptions: true
  });
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) throw new Error("Firebase消去失敗: HTTP " + code);
  return true;
}

function getFirebaseDatabaseAccessToken(account) {
  const cache = CacheService.getScriptCache();
  const cacheKey = ("firebase-database-access-token-" + account.clientEmail).slice(0, 240);
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const issuedAt = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64UrlEncode(JSON.stringify({
      iss: account.clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email",
      aud: "https://oauth2.googleapis.com/token",
      iat: issuedAt,
      exp: issuedAt + 3600
    }));
    const unsignedJwt = header + "." + claim;
    const signature = base64UrlEncode(Utilities.computeRsaSha256Signature(unsignedJwt, account.privateKey));
    const response = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", {
      method: "post",
      contentType: "application/x-www-form-urlencoded",
      payload: {
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: unsignedJwt + "." + signature
      },
      muteHttpExceptions: true
    });
    if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) return "";
    const token = cleanCell(JSON.parse(response.getContentText()).access_token);
    if (token) cache.put(cacheKey, token, 3300);
    return token;
  } catch (error) {
    console.error("Firebase Databaseアクセストークン取得失敗", error);
    return "";
  }
}

function clearChatDataRows(sheet) {
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const rowCount = sheet.getLastRow() - 1;
  const columnCount = Math.max(1, sheet.getLastColumn());
  sheet.getRange(2, 1, rowCount, columnCount).clearContent();
  return rowCount;
}

function getUserTokenSecret() {
  const properties = PropertiesService.getScriptProperties();
  let secret = properties.getProperty("USER_TOKEN_SECRET");
  if (!secret) {
    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      secret = properties.getProperty("USER_TOKEN_SECRET");
      if (!secret) {
        secret = Utilities.getUuid() + Utilities.getUuid();
        properties.setProperty("USER_TOKEN_SECRET", secret);
      }
    } finally {
      if (lock.hasLock()) lock.releaseLock();
    }
  }
  return secret;
}

function createUserSessionToken(userId, sessionVersion) {
  const payload = JSON.stringify({ userId: cleanCell(userId), version: cleanCell(sessionVersion), expiresAt: Date.now() + USER_SESSION_DURATION_MS });
  // 日本語（カタカナなど）のユーザーIDでも壊れないよう、UTF-8 を明示して符号化する。
  // 文字コードを指定しないと日本語が「?」に化け、検証時にユーザーIDが一致せずログイン直後に追い出されていた（ASCIIのIDの結果は従来と同じ）
  const encodedPayload = Utilities.base64EncodeWebSafe(payload, Utilities.Charset.UTF_8);
  const signature = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(encodedPayload, getUserTokenSecret()));
  return encodedPayload + "." + signature;
}

function getUserIdFromSessionToken(token) {
  try {
    if (String(token || "").length > 2048) return "";
    const parts = String(token || "").split(".");
    if (parts.length !== 2) return "";
    const expected = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], getUserTokenSecret()));
    if (!constantTimeEquals(parts[1], expected)) return "";
    const payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString("UTF-8"));
    if (!payload || !cleanCell(payload.userId) || Date.now() > Number(payload.expiresAt || 0)) return "";
    if (CacheService.getScriptCache().get("revoked-user-" + cleanCell(payload.userId))) return "";
    return { userId: cleanCell(payload.userId), version: cleanCell(payload.version), cacheKey: "auth-session-" + parts[1].slice(0, 48) };
  } catch (error) {
    return "";
  }
}

function isAuthenticatedUserRequest(data, actorId, sheetUser) {
  const tokenSession = getUserIdFromSessionToken(data && data.sessionToken);
  if (!tokenSession || tokenSession.userId !== cleanCell(actorId)) return false;
  const authCache = CacheService.getScriptCache();
  if (authCache.get(tokenSession.cacheKey) === "1") return true;
  if (!sheetUser || sheetUser.getLastRow() <= 1) return false;
  const width = Math.min(13, sheetUser.getMaxColumns());
  const rows = sheetUser.getRange(2, 1, sheetUser.getLastRow() - 1, width).getValues();
  const userRow = rows.find(row => cleanCell(row[0]) === tokenSession.userId);
  const authenticated = Boolean(userRow && userRow[6] === true && cleanCell(userRow[12]) === tokenSession.version);
  if (authenticated) authCache.put(tokenSession.cacheKey, "1", 60);
  return authenticated;
}

function createAdminSessionToken() {
  const expiresAt = Date.now() + 6 * 60 * 60 * 1000;
  const payload = `${ADMIN_USER_ID}|${expiresAt}`;
  const signature = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payload, getAdminTokenSecret())
  );
  return Utilities.base64EncodeWebSafe(payload) + "." + signature;
}

function isAdminRequest(data) {
  if (!data || cleanCell(data.adminId) !== ADMIN_USER_ID || !data.adminToken) return false;
  if (String(data.adminToken).length > 2048) return false;
  try {
    const parts = String(data.adminToken).split(".");
    if (parts.length !== 2) return false;
    const payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString();
    const payloadParts = payload.split("|");
    if (payloadParts.length !== 2 || payloadParts[0] !== ADMIN_USER_ID) return false;
    if (!Number(payloadParts[1]) || Date.now() > Number(payloadParts[1])) return false;
    const expected = Utilities.base64EncodeWebSafe(
      Utilities.computeHmacSha256Signature(payload, getAdminTokenSecret())
    );
    return constantTimeEquals(parts[1], expected);
  } catch (e) {
    return false;
  }
}

function constantTimeEquals(left, right) {
  const a = String(left || "");
  const b = String(right || "");
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    try {
      sheet = ss.insertSheet(name);
    } catch (error) {
      // ほかの処理が先に作った場合は、読み直してそれを使う
      SpreadsheetApp.flush();
      sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
      if (!sheet) throw error;
    }
  }
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  return sheet;
}

function initializeUsageAnalytics() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureUsageSheets(ss);
  return "利用ログと日別分析シートを準備しました";
}

function ensureUsageSheets(ss) {
  const usageSheet = getOrCreateSheet(ss, "利用ログ", USAGE_LOG_HEADERS);
  const dailySheet = getOrCreateSheet(ss, "日別分析", DAILY_ANALYSIS_HEADERS);
  return { usageSheet: usageSheet, dailySheet: dailySheet };
}

function saveUsageLog(ss, data) {
  const userId = cleanCell(data && data.userId);
  if (!isSafeIdentifier(userId)) return { saved: false, skipped: true };

  const sourceMode = safeSheetText(data && data.sourceMode, 80) || "unknown";
  const result = ["success", "error", "started"].includes(cleanCell(data && data.result)) ? cleanCell(data.result) : "unknown";
  const rawDuration = Number(data && data.durationMs);
  const durationMs = Number.isFinite(rawDuration) ? Math.max(0, Math.min(600000, Math.round(rawDuration))) : 0;
  const errorMessage = safeSheetText(data && data.errorMessage, 300);
  const recordedAt = new Date();
  const dateKey = Utilities.formatDate(recordedAt, Session.getScriptTimeZone(), "yyyy-MM-dd");
  const userKey = createUsageUserKey(userId);
  const sheets = ensureUsageSheets(ss);
  const lock = LockService.getScriptLock();
  let locked = false;

  try {
    locked = lock.tryLock(1500);
    if (!locked) return { saved: false, skipped: true };
    sheets.usageSheet.appendRow([recordedAt, dateKey, userKey, getUsageFeatureLabel(sourceMode), sourceMode, result, durationMs, errorMessage]);
    upsertDailyAnalysis(sheets.dailySheet, dateKey, userKey, sourceMode, result, durationMs, recordedAt);
    return { saved: true, dateKey: dateKey };
  } catch (error) {
    console.error("利用ログ保存失敗", error);
    return { saved: false, skipped: true };
  } finally {
    if (locked && lock.hasLock()) lock.releaseLock();
  }
}

function saveUsageLogs(ss, data) {
  const userId = cleanCell(data && data.userId);
  if (!isSafeIdentifier(userId)) return { saved: false, skipped: true };
  const sourceEvents = Array.isArray(data && data.events) ? data.events.slice(0, 20) : [];
  if (sourceEvents.length === 0) return { saved: false, skipped: true };

  const recordedAt = new Date();
  const dateKey = Utilities.formatDate(recordedAt, Session.getScriptTimeZone(), "yyyy-MM-dd");
  const userKey = createUsageUserKey(userId);
  const events = sourceEvents.map(event => {
    const sourceMode = safeSheetText(event && event.sourceMode, 80) || "unknown";
    const result = ["success", "error", "started"].includes(cleanCell(event && event.result)) ? cleanCell(event.result) : "unknown";
    const rawDuration = Number(event && event.durationMs);
    const durationMs = Number.isFinite(rawDuration) ? Math.max(0, Math.min(600000, Math.round(rawDuration))) : 0;
    const errorMessage = safeSheetText(event && event.errorMessage, 300);
    return { sourceMode: sourceMode, result: result, durationMs: durationMs, errorMessage: errorMessage };
  });
  const sheets = ensureUsageSheets(ss);
  const lock = LockService.getScriptLock();
  let locked = false;

  try {
    locked = lock.tryLock(1500);
    if (!locked) return { saved: false, skipped: true };
    const rows = events.map(event => [recordedAt, dateKey, userKey, getUsageFeatureLabel(event.sourceMode), event.sourceMode, event.result, event.durationMs, event.errorMessage]);
    const firstRow = Math.max(2, sheets.usageSheet.getLastRow() + 1);
    sheets.usageSheet.getRange(firstRow, 1, rows.length, USAGE_LOG_HEADERS.length).setValues(rows);
    upsertDailyAnalysisBatch(sheets.dailySheet, dateKey, userKey, events, recordedAt);
    return { saved: true, count: rows.length, dateKey: dateKey };
  } catch (error) {
    console.error("利用ログ一括保存失敗", error);
    return { saved: false, skipped: true };
  } finally {
    if (locked && lock.hasLock()) lock.releaseLock();
  }
}

function upsertDailyAnalysisBatch(sheet, dateKey, userKey, events, updatedAt) {
  const lastRow = sheet.getLastRow();
  const rows = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, DAILY_ANALYSIS_HEADERS.length).getValues() : [];
  let rowIndex = rows.findIndex(row => cleanCell(row[0]) === dateKey);
  let values;

  if (rowIndex < 0) {
    values = Array(DAILY_ANALYSIS_HEADERS.length).fill(0);
    values[0] = dateKey;
    values[17] = "[]";
    rowIndex = lastRow + 1;
  } else {
    values = rows[rowIndex].slice(0, DAILY_ANALYSIS_HEADERS.length);
    rowIndex += 2;
  }

  const userKeys = parseUsageUserKeys(values[17]);
  if (userKey && !userKeys.includes(userKey)) userKeys.push(userKey);
  values[1] = userKeys.length;
  const featureColumnMap = { "ログイン": 5, "募集": 6, "チャット": 7, "AI相談": 8, "顔認証": 9, "LINE": 10, "通報・ブロック": 11 };

  events.forEach(event => {
    values[2] = Number(values[2] || 0) + 1;
    if (event.result === "success") values[3] = Number(values[3] || 0) + 1;
    if (event.result === "error") values[4] = Number(values[4] || 0) + 1;
    const feature = getUsageFeatureLabel(event.sourceMode);
    const featureColumn = featureColumnMap[feature];
    if (featureColumn) values[featureColumn] = Number(values[featureColumn] || 0) + 1;
    if (event.result === "error") values[12] = Number(values[12] || 0) + 1;
    if (event.durationMs > 0) {
      values[14] = Number(values[14] || 0) + event.durationMs;
      values[15] = Number(values[15] || 0) + 1;
    }
  });

  values[13] = values[15] > 0 ? Math.round(values[14] / values[15]) : 0;
  values[16] = updatedAt;
  values[17] = JSON.stringify(userKeys.slice(-500));
  sheet.getRange(rowIndex, 1, 1, DAILY_ANALYSIS_HEADERS.length).setValues([values]);
}

function createUsageUserKey(userId) {
  const signature = Utilities.computeHmacSha256Signature(cleanCell(userId), getUserTokenSecret());
  return Utilities.base64EncodeWebSafe(signature).slice(0, 22);
}

function getUsageFeatureLabel(sourceMode) {
  const mode = cleanCell(sourceMode);
  if (["login", "register", "verifyEmail", "forgotPassword", "resetPassword", "resendVerificationCode"].includes(mode)) return "ログイン";
  if (["verify_face_for_user", "verify_face_1toN", "updateFaceFeatures"].includes(mode)) return "顔認証";
  if (["getRecruitments", "postRecruitment", "deleteRecruitment"].includes(mode)) return "募集";
  if (["sendMessage", "getMessages", "getChatPartners", "markAsRead", "unsendMessage", "deleteChatHistory", "getUnreadCount", "getNotificationSummary", "getLatestIncomingMessage"].includes(mode)) return "チャット";
  if (["aiStudyChat", "aiStudyFeedback"].includes(mode)) return "AI相談";
  if (["createLineLinkCode", "unlinkLineAccount"].includes(mode)) return "LINE";
  if (["reportContent", "getReports", "updateReportStatus", "blockUser", "unblockUser", "getBlockedUsers"].includes(mode)) return "通報・ブロック";
  return "その他";
}

function upsertDailyAnalysis(sheet, dateKey, userKey, sourceMode, result, durationMs, updatedAt) {
  const lastRow = sheet.getLastRow();
  const rows = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, DAILY_ANALYSIS_HEADERS.length).getValues() : [];
  let rowIndex = rows.findIndex(row => cleanCell(row[0]) === dateKey);
  let values;

  if (rowIndex < 0) {
    values = Array(DAILY_ANALYSIS_HEADERS.length).fill(0);
    values[0] = dateKey;
    values[16] = updatedAt;
    values[17] = "[]";
    rowIndex = lastRow + 1;
  } else {
    values = rows[rowIndex].slice(0, DAILY_ANALYSIS_HEADERS.length);
    rowIndex += 2;
  }

  const userKeys = parseUsageUserKeys(values[17]);
  if (userKey && !userKeys.includes(userKey)) userKeys.push(userKey);
  values[1] = userKeys.length;
  values[2] = Number(values[2] || 0) + 1;
  if (result === "success") values[3] = Number(values[3] || 0) + 1;
  if (result === "error") values[4] = Number(values[4] || 0) + 1;

  const feature = getUsageFeatureLabel(sourceMode);
  const featureColumnMap = { "ログイン": 5, "募集": 6, "チャット": 7, "AI相談": 8, "顔認証": 9, "LINE": 10, "通報・ブロック": 11 };
  if (featureColumnMap[feature]) values[featureColumnMap[feature]] = Number(values[featureColumnMap[feature]] || 0) + 1;
  if (result === "error") values[12] = Number(values[12] || 0) + 1;
  if (durationMs > 0) {
    values[14] = Number(values[14] || 0) + durationMs;
    values[15] = Number(values[15] || 0) + 1;
    values[13] = Math.round(values[14] / values[15]);
  }
  values[16] = updatedAt;
  values[17] = JSON.stringify(userKeys.slice(-500));
  sheet.getRange(rowIndex, 1, 1, DAILY_ANALYSIS_HEADERS.length).setValues([values]);
}

function parseUsageUserKeys(value) {
  try {
    const parsed = JSON.parse(cleanCell(value) || "[]");
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === "string").slice(-500) : [];
  } catch (error) {
    return [];
  }
}

function getDailyAnalysisRows(ss, days) {
  const sheet = ss.getSheetByName("日別分析");
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const limit = Math.max(1, Math.min(90, Number(days) || 30));
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DAILY_ANALYSIS_HEADERS.length).getValues();
  return rows.slice(-limit).reverse().map(row => ({
    date: cleanCell(row[0]),
    uniqueUsers: Number(row[1]) || 0,
    events: Number(row[2]) || 0,
    successes: Number(row[3]) || 0,
    failures: Number(row[4]) || 0,
    loginCount: Number(row[5]) || 0,
    recruitmentCount: Number(row[6]) || 0,
    chatCount: Number(row[7]) || 0,
    aiCount: Number(row[8]) || 0,
    faceCount: Number(row[9]) || 0,
    lineCount: Number(row[10]) || 0,
    moderationCount: Number(row[11]) || 0,
    errorCount: Number(row[12]) || 0,
    averageDurationMs: Number(row[13]) || 0,
    updatedAt: row[16] || ""
  }));
}

function ensureUserSessionColumn(sheetUser) {
  if (sheetUser.getMaxColumns() < 13) sheetUser.insertColumnsAfter(sheetUser.getMaxColumns(), 13 - sheetUser.getMaxColumns());
  if (!sheetUser.getRange(1, 13).getValue()) sheetUser.getRange(1, 13).setValue("sessionVersion");
}

function ensureUserSchoolColumns(sheetUser) {
  ensureUserSessionColumn(sheetUser);
  if (sheetUser.getMaxColumns() < 15) sheetUser.insertColumnsAfter(sheetUser.getMaxColumns(), 15 - sheetUser.getMaxColumns());
  if (!sheetUser.getRange(1, 14).getValue()) sheetUser.getRange(1, 14).setValue("学年");
  if (!sheetUser.getRange(1, 15).getValue()) sheetUser.getRange(1, 15).setValue("学科");
  if (sheetUser.getMaxColumns() < 16) sheetUser.insertColumnsAfter(sheetUser.getMaxColumns(), 16 - sheetUser.getMaxColumns());
  if (!sheetUser.getRange(1, 16).getValue()) sheetUser.getRange(1, 16).setValue("規約への同意");
}

function ensureRecruitmentDurationColumn(sheetRecruit) {
  if (sheetRecruit.getLastRow() === 0) {
    sheetRecruit.getRange(1, 1, 1, 8).setValues([["名前", "学年", "学科", "勉強内容", "投稿時刻", "UserID", "tags", "表示時間（分）"]]);
    return;
  }

  if (!sheetRecruit.getRange(1, 8).getValue()) {
    sheetRecruit.getRange(1, 8).setValue("表示時間（分）");
  }
}

function ensureChatColumns(sheetChat) {
  if (sheetChat.getMaxColumns() < 9) sheetChat.insertColumnsAfter(sheetChat.getMaxColumns(), 9 - sheetChat.getMaxColumns());
  if (sheetChat.getLastRow() === 0) {
    sheetChat.getRange(1, 1, 1, 9).setValues([["送信元", "送信先", "内容", "日時", "既読", "メッセージID", "状態", "添付JSON", "返信先"]]);
    return;
  }
  if (!sheetChat.getRange(1, 9).getValue()) sheetChat.getRange(1, 9).setValue("返信先");

  if (!sheetChat.getRange(1, 6).getValue()) sheetChat.getRange(1, 6).setValue("メッセージID");
  if (!sheetChat.getRange(1, 7).getValue()) sheetChat.getRange(1, 7).setValue("状態");
  if (!sheetChat.getRange(1, 8).getValue()) sheetChat.getRange(1, 8).setValue("添付JSON");
}

// 条件に合う募集の行を、下から limit 件まで消す。ほかの処理で行がずれないよう、鍵をかけて読んでから消す。
// 戻り値は消した件数（混み合っていて鍵が取れないときは null）
function removeRecruitRows(sheet, matches, limit) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(WRITE_LOCK_WAIT_MS)) return null;
  try {
    SpreadsheetApp.flush();
    const rows = sheet.getDataRange().getValues();
    let removed = 0;
    for (let i = rows.length - 1; i >= 1 && !(limit && removed >= limit); i--) {
      if (matches(rows[i])) { sheet.deleteRow(i + 1); removed++; }
    }
    return removed;
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function appendChatRow(sheetChat, rowData) {
  const nextRow = Math.max(sheetChat.getLastRow() + 1, 2);
  sheetChat.getRange(nextRow, 1, 1, rowData.length).setValues([rowData]);
}

function getChatRows(sheetChat) {
  const lastRow = sheetChat.getLastRow();
  return lastRow > 0 ? sheetChat.getRange(1, 1, lastRow, Math.min(9, sheetChat.getMaxColumns())).getValues() : [];
}

function chatMessageExists(sheetChat, senderId, messageId) {
  if (!sheetChat || !senderId || !messageId || sheetChat.getLastRow() <= 1) return false;
  const lastRow = sheetChat.getLastRow();
  const startRow = Math.max(2, lastRow - 199);
  const rows = sheetChat.getRange(startRow, 1, lastRow - startRow + 1, 6).getValues();
  return rows.some(row => cleanCell(row[0]) === senderId && cleanCell(row[5]) === messageId);
}

function getChatImageFolder() {
  const properties = PropertiesService.getScriptProperties();
  const savedFolderId = properties.getProperty("CHAT_IMAGE_FOLDER_ID");

  if (savedFolderId) {
    try {
      return DriveApp.getFolderById(savedFolderId);
    } catch (e) {
      properties.deleteProperty("CHAT_IMAGE_FOLDER_ID");
    }
  }

  const folder = DriveApp.createFolder("平工マッチング_チャット画像");
  properties.setProperty("CHAT_IMAGE_FOLDER_ID", folder.getId());
  return folder;
}

function authorizeChatDrive() {
  const folder = getChatImageFolder();
  Logger.log("チャット画像フォルダを使用できます: " + folder.getUrl());
  return "チャット画像保存用のDrive権限を確認しました";
}

function saveChatAttachments(attachments, senderId) {
  if (!Array.isArray(attachments) || attachments.length === 0) return [];

  const folder = getChatImageFolder();
  const savedUrls = [];
  const errors = [];
  let totalBytes = 0;

  attachments.slice(0, 8).forEach((attachment, index) => {
    let createdFile = null;
    try {
      const dataUrl = String(attachment && attachment.data || "");
      const commaIndex = dataUrl.indexOf(",");
      if (commaIndex < 0) throw new Error("画像データの形式が正しくありません");

      const metadata = dataUrl.slice(0, commaIndex);
      const base64 = dataUrl.slice(commaIndex + 1);
      const mimeMatch = metadata.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64$/);
      const mimeType = mimeMatch ? mimeMatch[1].toLowerCase() : "image/jpeg";
      if (!mimeMatch || !["image/jpeg", "image/png", "image/webp"].includes(mimeType)) throw new Error("JPEG・PNG・WebP以外の画像は送信できません");

      const bytes = Utilities.base64Decode(base64);
      if (bytes.length > 450 * 1024) throw new Error("画像容量が450KBを超えています");
      totalBytes += bytes.length;
      if (totalBytes > 2 * 1024 * 1024) throw new Error("画像の合計容量が2MBを超えています");

      const originalName = cleanCell(attachment && attachment.name) || `image-${index + 1}.jpg`;
      const safeName = originalName.replace(/[^\w.\-ぁ-んァ-ヶ一-龠]/g, "_").slice(0, 80);
      const fileName = `${Date.now()}_${cleanCell(senderId) || "user"}_${safeName}`;
      try {
        createdFile = folder.createFile(Utilities.newBlob(bytes, mimeType, fileName));
      } catch (createError) {
        throw new Error("Driveへの画像ファイル作成に失敗しました: " + String(createError && createError.message ? createError.message : createError));
      }
      savedUrls.push(`https://drive.google.com/thumbnail?id=${encodeURIComponent(createdFile.getId())}&sz=w1200`);
    } catch (e) {
      if (createdFile) {
        try { createdFile.setTrashed(true); } catch (cleanupError) { console.error("未使用画像を片付けられませんでした", cleanupError); }
      }
      console.log(`チャット画像保存失敗: ${e}`);
      const detail = String(e && e.message ? e.message : e).replace(/\s+/g, " ").slice(0, 160);
      errors.push(`画像${index + 1}: ${detail}`);
    }
  });

  if (errors.length > 0) {
    deleteChatAttachmentUrls(savedUrls);
    throw new Error(errors.join(" / "));
  }
  return savedUrls;
}

function parseAttachmentCell(value) {
  try {
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

// 画像を削除し、消せた数を返す。ゴミ箱に入れるだけではフォルダの公開設定を引き継いだままになるので、
// 先に公開しているフォルダの外へ出してから削除する
function deleteChatAttachmentUrls(urls) {
  let removed = 0;
  (Array.isArray(urls) ? urls : []).forEach(url => {
    try {
      const match = String(url || "").match(/[?&]id=([^&]+)/);
      if (!match || !match[1]) return;
      const file = DriveApp.getFileById(decodeURIComponent(match[1]));
      try { file.moveTo(DriveApp.getRootFolder()); } catch (moveError) { console.error("画像をフォルダから移せませんでした", moveError); }
      try { file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.VIEW); } catch (sharingError) { console.error("画像の共有を解除できませんでした", sharingError); }
      file.setTrashed(true);
      removed++;
    } catch (error) {
      console.error("チャット画像の削除失敗", error);
    }
  });
  return removed;
}

function getChatHiddenAt(sheetHiddenChat, user1, user2) {
  if (!sheetHiddenChat || sheetHiddenChat.getLastRow() <= 1) return 0;

  const rows = sheetHiddenChat.getDataRange().getValues();
  let hiddenAt = 0;

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] !== user1 || rows[i][1] !== user2) continue;
    const currentHiddenAt = new Date(rows[i][2]).getTime();
    if (!Number.isNaN(currentHiddenAt) && currentHiddenAt > hiddenAt) {
      hiddenAt = currentHiddenAt;
    }
  }

  return hiddenAt;
}

function normalizeRecruitmentDuration(value) {
  const minutes = Number(value);
  return RECRUITMENT_DURATION_MINUTES.includes(minutes) ? minutes : 1440;
}

function touchOnlineUser(sheetOnline, userId) {
  const lock = LockService.getScriptLock();

  try {
    lock.waitLock(3000);
    const rows = sheetOnline.getLastRow() > 1 ? sheetOnline.getDataRange().getValues() : [];
    let rowIndex = -1;

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || "") === userId) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      sheetOnline.appendRow([userId, new Date()]);
    } else {
      sheetOnline.getRange(rowIndex, 2).setValue(new Date());
    }
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function getOnlineUserIds(sheetOnline) {
  if (!sheetOnline || sheetOnline.getLastRow() <= 1) return [];

  const cutoff = Date.now() - ONLINE_TIMEOUT_MS;
  const rows = sheetOnline.getDataRange().getValues();
  const userIds = [];
  const seen = {};

  for (let i = 1; i < rows.length; i++) {
    const userId = String(rows[i][0] || "").trim();
    const lastSeen = new Date(rows[i][1]).getTime();

    if (userId && !Number.isNaN(lastSeen) && lastSeen >= cutoff && !seen[userId]) {
      seen[userId] = true;
      userIds.push(userId);
    }
  }

  return userIds;
}

function userExists(sheetUser, userId) {
  if (!sheetUser || sheetUser.getLastRow() <= 1) return false;
  const rows = sheetUser.getDataRange().getValues();
  return rows.slice(1).some(row => row[0] === userId || row[5] === userId);
}

function isBlockedBetween(sheetBlock, userA, userB) {
  if (!sheetBlock || !userA || !userB || sheetBlock.getLastRow() <= 1) return false;
  const rows = sheetBlock.getDataRange().getValues();
  return isBlockedInRows(rows, userA, userB);
}

function getBlockedPartnerIds(sheetBlock, userId) {
  const partners = new Set();
  if (!sheetBlock || !userId || sheetBlock.getLastRow() <= 1) return partners;
  const rows = sheetBlock.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (cleanCell(rows[i][3]) === "解除") continue;
    if (cleanCell(rows[i][0]) === userId) partners.add(cleanCell(rows[i][1]));
    if (cleanCell(rows[i][1]) === userId) partners.add(cleanCell(rows[i][0]));
  }
  return partners;
}

function isBlockedInRows(rows, userA, userB) {
  if (!Array.isArray(rows) || !userA || !userB) return false;
  return rows.slice(1).some(row => {
    if (row[3] === "解除") return false;
    return (row[0] === userA && row[1] === userB) || (row[0] === userB && row[1] === userA);
  });
}

function hasWeakNumberSequence(password) {
  const numberRuns = String(password).match(/\d{4,}/g) || [];
  return numberRuns.some(run => {
    for (let i = 0; i <= run.length - 4; i++) {
      const digits = run.slice(i, i + 4).split("").map(Number);
      const same = digits.every(digit => digit === digits[0]);
      const ascending = digits.slice(1).every((digit, index) => digit === (digits[index] + 1) % 10);
      const descending = digits.slice(1).every((digit, index) => digit === (digits[index] + 9) % 10);
      if (same || ascending || descending) return true;
    }
    return false;
  });
}

function validatePasswordPolicy(password) {
  const value = String(password || "");
  if (value.length < 4) return "パスワードは4文字以上で入力してください";
  if (value.length > 128) return "パスワードは128文字以内で入力してください";
  if (!/^[\x21-\x7E]+$/.test(value)) return "パスワードは半角英数字・記号のみ使用できます";
  if (!/[A-Z]/.test(value)) return "パスワードに英大文字を1文字以上含めてください";
  if (!/[a-z]/.test(value)) return "パスワードに英小文字を1文字以上含めてください";
  if (!/[0-9]/.test(value)) return "パスワードに数字を1文字以上含めてください";
  if (!/[^A-Za-z0-9]/.test(value)) return "パスワードに記号を1文字以上含めてください";
  if (hasWeakNumberSequence(value)) return "同じ数字4桁の繰り返しや、1234・4321のような4桁の連番は使用できません";
  return "";
}

// 管理者による再設定用の仮パスワード（12文字。英大文字・英小文字・数字・記号を必ず含み、紛らわしい文字は使わない）
function generateTemporaryPassword() {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "#$%&+=?@"];
  const all = sets.join("");
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid())
      .map(b => (b + 256) % 256);
    const chars = sets.map((set, i) => set[bytes[i] % set.length]);
    for (let i = sets.length; i < 12; i++) chars.push(all[bytes[i] % all.length]);
    for (let i = chars.length - 1; i > 0; i--) {
      const j = bytes[12 + i] % (i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    const password = chars.join("");
    if (!validatePasswordPolicy(password)) return password;
  }
  throw new Error("仮パスワードを生成できませんでした");
}

function hashPassword(password) {
  const salt = Utilities.getUuid().replace(/-/g, "");
  const signature = Utilities.computeHmacSha256Signature(String(password || ""), getUserTokenSecret() + "|" + salt);
  return "v2$" + salt + "$" + Utilities.base64EncodeWebSafe(signature);
}

function legacyPasswordHash(password) {
  const rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(password || ""), Utilities.Charset.UTF_8);
  return rawHash.map(byte => {
    const v = (byte < 0 ? byte + 256 : byte).toString(16);
    return v.length === 1 ? "0" + v : v;
  }).join("");
}

function verifyPassword(savedPassword, inputPassword) {
  const saved = String(savedPassword || "");
  if (saved.startsWith("v2$")) {
    const parts = saved.split("$");
    if (parts.length !== 3 || !parts[1] || !parts[2]) return false;
    const signature = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(inputPassword || ""), getUserTokenSecret() + "|" + parts[1]));
    return constantTimeEquals(parts[2], signature);
  }
  return constantTimeEquals(saved, legacyPasswordHash(inputPassword));
}

// ===== 凍結（BAN） =====
// ユーザーシートのG列：true＝認証済み、false＝メール認証待ち、"BANNED"＝管理者が凍結
const USER_BANNED_MARK = "BANNED";
const USER_BANNED_MESSAGE = "このアカウントは管理者によって利用停止されています。心当たりがない場合は、意見箱からお問い合わせください。";
// メール未認証で、認証コードの期限が切れている仮登録の行か
function isExpiredPendingUserRow(row) {
  if (!row || row[6] === true || isBannedUserRow(row)) return false;
  const expiry = Number(row[8]);
  return !expiry || Date.now() > expiry;
}

function isBannedUserRow(row) {
  if (!row) return false;
  if (cleanCell(row[6]).toUpperCase() === USER_BANNED_MARK) return true;
  // 以前の凍結（G列を false にしていた）：認証コード（H列）が残っていない false は凍結とみなす
  return row[6] === false && !cleanCell(row[7]) && Boolean(cleanCell(row[0]));
}

function generateResetToken() { return Utilities.getUuid(); }
// ---- アカウント関連メール ----
// 迷惑メール判定を避けるため、件名と本文の内容を一致させ、送信元・受信理由・心当たりがない場合の案内を必ず入れる。
// テキスト版と同じ内容の HTML 版も付ける（リンクは表示文字列と実際の URL を同じにする）。
const MAIL_SENDER_NAME = "平工マッチング";
const CONTACT_CATEGORIES = ["ログインできない", "メールが届かない", "ユーザID・パスワード", "利用停止について", "不具合の報告", "その他"];

function escapeMailHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function sendAccountMail(to, subject, paragraphs, highlight, notes) {
  const footer = [
    "このメールに心当たりがない場合は、どなたかが誤ってあなたのメールアドレスを入力した可能性があります。何もせずにこのメールを削除してください。",
    `${MAIL_SENDER_NAME}（平工生向けの学習マッチングサービス）`,
    "※このメールは送信専用のため、返信いただいてもお答えできません。"
  ];

  const textParts = paragraphs.slice();
  if (highlight) textParts.push(`${highlight.label}：${highlight.value}`);
  const body = textParts.concat(notes || [], ["――――――――――"], footer).join("\n\n");

  const p = text => `<p style="margin:0 0 16px;line-height:1.7;">${escapeMailHtml(text)}</p>`;
  let highlightHtml = "";
  if (highlight && highlight.isLink) {
    const url = escapeMailHtml(highlight.value);
    highlightHtml = `<p style="margin:0 0 16px;line-height:1.7;">${escapeMailHtml(highlight.label)}：<br><a href="${url}" style="color:#2563eb;word-break:break-all;">${url}</a></p>`;
  } else if (highlight) {
    highlightHtml = `<p style="margin:0 0 6px;color:#555;">${escapeMailHtml(highlight.label)}</p>`
      + `<p style="margin:0 0 20px;font-size:28px;font-weight:bold;letter-spacing:6px;">${escapeMailHtml(highlight.value)}</p>`;
  }
  const htmlBody = `<div style="font-family:sans-serif;color:#222;font-size:15px;max-width:560px;">`
    + paragraphs.map(p).join("")
    + highlightHtml
    + (notes || []).map(p).join("")
    + `<hr style="border:none;border-top:1px solid #ddd;margin:24px 0;">`
    + `<div style="font-size:13px;color:#666;">${footer.map(p).join("")}</div>`
    + `</div>`;

  MailApp.sendEmail({ to, name: MAIL_SENDER_NAME, subject, body, htmlBody });
}

function sendVerificationCodeMail(to, userId, code) {
  sendAccountMail(to, `【${MAIL_SENDER_NAME}】メールアドレス確認用の認証コード`, [
    `${userId} 様`,
    `${MAIL_SENDER_NAME}へのご登録ありがとうございます。登録を完了するため、下記の6桁の認証コードを登録画面に入力してください。`
  ], { label: "認証コード", value: code }, [
    "認証コードの有効期限は、このメールの送信から10分間です。"
  ]);
}

function sendAccountRecoveryMail(to, userId, resetLink) {
  sendAccountMail(to, `【${MAIL_SENDER_NAME}】ユーザIDとパスワード再設定のご案内`, [
    `${MAIL_SENDER_NAME}で、ユーザID・パスワードのお問い合わせを受け付けました。`,
    `このメールアドレスで登録されているユーザIDは「${userId}」です。ログイン画面でこのユーザIDを入力してください。`,
    "パスワードを忘れた場合は、下記のページを開いて新しいパスワードを設定してください。"
  ], { label: "パスワード再設定ページ", value: resetLink, isLink: true }, [
    "再設定ページの有効期限は、このメールの送信から30分間です。パスワードを覚えている場合は、何もしなくてもそのままログインできます。"
  ]);
}

function sendPasswordResetMail(to, userId, resetLink) {
  sendAccountMail(to, `【${MAIL_SENDER_NAME}】パスワード再設定のご案内`, [
    `${userId} 様`,
    `${MAIL_SENDER_NAME}で、パスワード再設定のお手続きを受け付けました。下記のページを開き、新しいパスワードを設定してください。`
  ], { label: "パスワード再設定ページ", value: resetLink, isLink: true }, [
    "このページの有効期限は、このメールの送信から30分間です。パスワードを再設定しない場合、現在のパスワードはそのまま使えます。"
  ]);
}

function generateVerificationCode() { return Math.floor(100000 + Math.random() * 900000).toString(); }

function generateLineLinkCode(linkSheet) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const existing = linkSheet && linkSheet.getLastRow() > 1 ? linkSheet.getRange(2, 2, linkSheet.getLastRow() - 1, 1).getValues().flat().map(cleanCell) : [];
  for (let attempt = 0; attempt < 10; attempt++) {
    let code = "";
    for (let i = 0; i < 8; i++) code += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    if (!existing.includes(code)) return code;
  }
  return Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase();
}

function upsertAndroidDeviceToken(deviceSheet, userId, fcmToken, platform) {
  const now = new Date();
  if (deviceSheet.getLastRow() > 1) {
    const rows = deviceSheet.getRange(2, 1, deviceSheet.getLastRow() - 1, 5).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (cleanCell(rows[i][1]) !== fcmToken) continue;
      deviceSheet.getRange(i + 2, 1, 1, 5).setValues([[userId, safeSheetText(fcmToken, 4096), safeSheetText(platform, 32), now, "有効"]]);
      return;
    }
  }
  deviceSheet.appendRow([userId, safeSheetText(fcmToken, 4096), safeSheetText(platform, 32), now, "有効"]);
}

function getFcmServiceAccount() {
  const properties = PropertiesService.getScriptProperties();
  const jsonText = properties.getProperty("FCM_SERVICE_ACCOUNT_JSON") || "";
  let account = null;
  if (jsonText) {
    try {
      account = JSON.parse(jsonText);
    } catch (e) {
      console.error("FCM_SERVICE_ACCOUNT_JSONの解析に失敗しました", e);
      return null;
    }
  }

  const projectId = cleanCell((account && account.project_id) || properties.getProperty("FCM_PROJECT_ID"));
  const clientEmail = cleanCell((account && account.client_email) || properties.getProperty("FCM_CLIENT_EMAIL"));
  const privateKey = String((account && account.private_key) || properties.getProperty("FCM_PRIVATE_KEY") || "").replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) return null;
  return { projectId: projectId, clientEmail: clientEmail, privateKey: privateKey };
}

function base64UrlEncode(value) {
  const bytes = typeof value === "string" ? Utilities.newBlob(value).getBytes() : value;
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/g, "");
}

function getFcmAccessToken(account, cacheKey) {
  const cache = CacheService.getScriptCache();
  const tokenCacheKey = cacheKey || "fcm-access-token";
  const cached = cache.get(tokenCacheKey);
  if (cached) return cached;

  try {
    const issuedAt = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64UrlEncode(JSON.stringify({
      iss: account.clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: issuedAt,
      exp: issuedAt + 3600
    }));
    const unsignedJwt = header + "." + claim;
    const signature = base64UrlEncode(Utilities.computeRsaSha256Signature(unsignedJwt, account.privateKey));
    const assertion = unsignedJwt + "." + signature;
    const response = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", {
      method: "post",
      contentType: "application/x-www-form-urlencoded",
      payload: {
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: assertion
      },
      muteHttpExceptions: true
    });
    if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
      console.error("FCMアクセストークン取得失敗", response.getResponseCode(), response.getContentText().slice(0, 500));
      return "";
    }
    const token = cleanCell(JSON.parse(response.getContentText()).access_token);
    if (token) cache.put(tokenCacheKey, token, 3300);
    return token;
  } catch (error) {
    console.error("FCMアクセストークン取得エラー", error);
    return "";
  }
}

// ===== アカウントの削除と、削除したIDの管理 =====
// 退会した人のIDをそのまま残さないよう、元に戻せない照合値で記録する
function retiredIdKey(userId) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(base64UrlEncode("retired-id:" + normalizeUserId(userId)), getUserTokenSecret()));
}

function isRetiredUserId(ss, userId) {
  const sheet = ss.getSheetByName(RETIRED_ID_SHEET);
  if (!sheet || sheet.getLastRow() <= 1) return false;
  const key = retiredIdKey(userId);
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues().some(row => cleanCell(row[0]) === key);
}

function retireUserId(ss, userId, note) {
  if (isRetiredUserId(ss, userId)) return false;
  getOrCreateSheet(ss, RETIRED_ID_SHEET, RETIRED_ID_HEADERS).appendRow([retiredIdKey(userId), new Date(), note || "削除"]);
  return true;
}

function collectTracedUserIds(ss) {
  const found = [];
  USED_ID_TRACE_SHEETS.forEach(([name, columns]) => {
    const sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() <= 1) return;
    sheet.getDataRange().getValues().slice(1).forEach(row => columns.forEach(column => {
      const id = cleanCell(row[column]);
      if (id) found.push(id);
    }));
  });
  return found;
}

// 削除の記録がない時期に消されたアカウントのIDも、データが残っていれば使わせない
function hasPastUserData(ss, userId) {
  const target = normalizeUserId(userId);
  return collectTracedUserIds(ss).some(id => normalizeUserId(id) === target);
}

// 条件に合う行を削除する（下から、続いている行はまとめて消す）
function deleteSheetRows(sheet, matches) {
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const rows = sheet.getDataRange().getValues();
  let removed = 0;
  for (let end = rows.length - 1; end >= 1; end--) {
    if (!matches(rows[end])) continue;
    let start = end;
    while (start - 1 >= 1 && matches(rows[start - 1])) start--;
    const count = end - start + 1;
    try {
      sheet.deleteRows(start + 1, count);
    } catch (error) {
      // 見出し以外の行をすべて消すことはできないため、その場合は中身を空にする
      sheet.getRange(start + 1, 1, count, rows[0].length).clearContent();
    }
    removed += count;
    end = start;
  }
  return removed;
}

// そのユーザーの記録をシートから消し、チャットに添付されていた画像のURLを返す
function removeUserSheetData(ss, userId) {
  const target = cleanCell(userId);
  const chatSheet = ss.getSheetByName("チャット");
  const attachments = [];
  if (chatSheet && chatSheet.getLastRow() > 1) {
    getChatRows(chatSheet).slice(1).forEach(row => {
      if (cleanCell(row[0]) === target || cleanCell(row[1]) === target) attachments.push(...parseAttachmentCell(row[7]));
    });
  }
  updateAnnouncementRecipients(ss, target, "");
  USER_DATA_SHEETS.forEach(([name, columns]) => {
    deleteSheetRows(ss.getSheetByName(name), row => columns.some(column => cleanCell(row[column]) === target));
  });
  return attachments;
}

function firebaseDatabaseRequest(token, method, path, body) {
  const options = { method: method, headers: { Authorization: "Bearer " + token }, muteHttpExceptions: true };
  if (body !== undefined) {
    options.contentType = "application/json";
    options.payload = JSON.stringify(body);
  }
  const query = path.indexOf("?") >= 0 ? path.slice(path.indexOf("?")) : "";
  const resource = query ? path.slice(0, path.indexOf("?")) : path;
  const response = UrlFetchApp.fetch(FIREBASE_DATABASE_URL.replace(/\/+$/, "") + "/" + resource + ".json" + query, options);
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) throw new Error("Firebaseの操作に失敗しました: HTTP " + code);
  return JSON.parse(response.getContentText() || "null");
}

// Firebaseチャットを設定していない場合は空文字を返す
function getFirebaseAdminToken() {
  const account = getWebPushServiceAccount();
  if (!account) return "";
  const token = getFirebaseDatabaseAccessToken(account);
  if (!token) throw new Error("Firebaseの管理用トークンを取得できません");
  return token;
}

// そのユーザーが参加した会話を、相手側の一覧も含めて Firebase から消す
function deleteFirebaseUserData(userId) {
  const token = getFirebaseAdminToken();
  if (!token) return;
  const uid = firebaseUserUid(userId);
  const inbox = firebaseDatabaseRequest(token, "get", "inbox/" + uid) || {};
  const updates = {};
  updates["inbox/" + uid] = null;
  updates["hidden/" + uid] = null;
  Object.keys(inbox).forEach(key => {
    const message = inbox[key] || {};
    const partner = message.fromUid === uid ? message.toUid : message.fromUid;
    // パスに使うので、決まった形の値だけを扱う
    if (!/^u_[A-Za-z0-9_-]+$/.test(String(partner || "")) || partner === uid) return;
    updates["chats/" + [uid, partner].sort().join("/")] = null;
    updates["inbox/" + partner + "/" + key] = null;
    updates["hidden/" + partner + "/" + uid] = null;
  });
  firebaseDatabaseRequest(token, "patch", "", updates);
}

function userIdFromFirebaseUid(uid) {
  const encoded = String(uid || "").replace(/^u_/, "");
  const padded = encoded + "===".slice((encoded.length + 3) % 4);
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(padded)).getDataAsString("UTF-8");
}

// ===== 一度だけ実行する後片付け =====
// Apps Script のエディタで runPrivacyMaintenance を選んで「実行」する（サイトからは呼び出せない）。
// 何度実行しても問題ない。結果は実行ログに件数だけを表示する
function runPrivacyMaintenance() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const userSheet = ss.getSheetByName("シート1");
  if (!userSheet || userSheet.getLastRow() <= 1) throw new Error("ユーザーのシートが見つかりません");
  const userRows = userSheet.getDataRange().getValues();
  const current = new Set(userRows.slice(1).map(row => normalizeUserId(row[0])));

  // 1. 以前削除されたアカウントのIDを、再登録できないように記録する
  const traced = collectTracedUserIds(ss);
  try {
    const token = getFirebaseAdminToken();
    if (token) {
      Object.keys(firebaseDatabaseRequest(token, "get", "inbox?shallow=true") || {}).forEach(uid => traced.push(userIdFromFirebaseUid(uid)));
      console.log("Firebaseの確認：成功");
    } else {
      console.log("Firebaseの確認：設定がないため省略しました");
    }
  } catch (error) {
    console.error("Firebaseの確認：失敗しました。このままだとアカウント削除時にFirebaseの会話を消せません。" + error);
  }
  let retired = 0;
  new Set(traced.map(normalizeUserId)).forEach(id => {
    if (id && id !== ADMIN_USER_ID && !current.has(id) && retireUserId(ss, id, "過去の削除分")) retired++;
  });
  console.log("使えないIDとして追加した数: " + retired);

  // 2. 以前に送信を取り消した画像を削除する（取り消し前の添付は chat-copy に残っている）
  const chatSheet = ss.getSheetByName("チャット");
  const copySheet = ss.getSheetByName("chat-copy");
  let removedImages = 0;
  if (chatSheet && chatSheet.getLastRow() > 1 && copySheet && copySheet.getLastRow() > 1) {
    const unsent = new Set(getChatRows(chatSheet).slice(1).filter(row => row[6] === "unsent").map(row => cleanCell(row[0]) + "\n" + cleanCell(row[5])));
    getChatRows(copySheet).slice(1).forEach(row => {
      if (unsent.has(cleanCell(row[0]) + "\n" + cleanCell(row[5]))) removedImages += deleteChatAttachmentUrls(parseAttachmentCell(row[7]));
    });
  }
  console.log("削除した取り消し済みの画像: " + removedImages);

  // 3. 管理者の顔情報を消す
  const adminIndex = userRows.findIndex((row, i) => i > 0 && cleanCell(row[0]) === ADMIN_USER_ID);
  const hadFace = adminIndex > 0 && Boolean(userRows[adminIndex][3]);
  if (hadFace) userSheet.getRange(adminIndex + 1, 4).setValue("");
  console.log("管理者の顔情報: " + (hadFace ? "消しました" : "登録はありません"));
}

// ===== 削除後に同じIDで登録し直された可能性があるアカウントを探す =====
// Apps Script のエディタで checkPossiblyReusedUserIds を選んで「実行」する。何も変更せず、実行ログに表示するだけ。
// 登録日時は保存していないので確定はできない。ユーザーのシートは登録した順に並ぶことを使い、
// 「上の行の人（先に登録した人）のだれよりも古い記録を持つ人」を確認の候補にする。
// records は [{ time, ids: [その記録に関わるユーザーID] }]。候補の本人が関わる記録は、比べる相手の分から除く
// （前の持ち主とのやり取りは相手の記録にもなるため、含めると見つけられない）
function findReusedUserIdCandidates(userIds, records) {
  const MARGIN = 24 * 60 * 60 * 1000;
  const recordsByUser = new Map();
  records.forEach(record => record.ids.forEach(id => {
    if (!recordsByUser.has(id)) recordsByUser.set(id, []);
    recordsByUser.get(id).push(record);
  }));
  const candidates = [];
  userIds.forEach((userId, position) => {
    const own = recordsByUser.get(userId);
    if (!own) return;
    const firstRecord = own.reduce((min, record) => Math.min(min, record.time), Infinity);
    let earliestAbove = Infinity;
    let countAbove = 0;
    userIds.slice(0, position).forEach(otherId => {
      let first = Infinity;
      (recordsByUser.get(otherId) || []).forEach(record => {
        if (!record.ids.includes(userId)) first = Math.min(first, record.time);
      });
      if (first === Infinity) return;
      earliestAbove = Math.min(earliestAbove, first);
      countAbove++;
    });
    if (countAbove >= 3 && firstRecord + MARGIN < earliestAbove) candidates.push({ userId: userId, firstRecord: firstRecord, earliestAbove: earliestAbove });
  });
  return candidates;
}

function checkPossiblyReusedUserIds() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const userSheet = ss.getSheetByName("シート1");
  if (!userSheet || userSheet.getLastRow() <= 1) throw new Error("ユーザーのシートが見つかりません");
  const userIds = userSheet.getDataRange().getValues().slice(1).map(row => cleanCell(row[0])).filter(id => id && id !== ADMIN_USER_ID);
  const records = [];
  const note = (ids, value) => {
    const time = value instanceof Date ? value.getTime() : typeof value === "number" ? value : Date.parse(value);
    const involved = ids.filter(Boolean);
    if (involved.length && time > 0) records.push({ time: time, ids: involved });
  };
  // [シート名, ユーザーIDの列, 日時の列]
  [["チャット", [0, 1], 3], ["chat-copy", [0, 1], 3], ["AIログ", [2], 0], ["リアクション", [1, 2], 4], ["通報", [1, 2], 8], ["チャット非表示", [0, 1], 2], ["募集", [5], 4]]
    .forEach(([name, columns, timeColumn]) => {
      const sheet = ss.getSheetByName(name);
      if (!sheet || sheet.getLastRow() <= 1) return;
      sheet.getDataRange().getValues().slice(1).forEach(row => note(columns.map(column => cleanCell(row[column])), row[timeColumn]));
    });
  try {
    const token = getFirebaseAdminToken();
    if (token) {
      const inboxes = firebaseDatabaseRequest(token, "get", "inbox") || {};
      Object.keys(inboxes).forEach(uid => Object.keys(inboxes[uid] || {}).forEach(key => {
        const message = inboxes[uid][key] || {};
        note([cleanCell(message.from), cleanCell(message.to)], Number(message.sentAt));
      }));
      console.log("Firebaseの確認：成功");
    }
  } catch (error) {
    console.error("Firebaseの確認：失敗しました。シートの記録だけで調べます。" + error);
  }
  const format = time => Utilities.formatDate(new Date(time), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const candidates = findReusedUserIdCandidates(userIds, records);
  candidates.forEach(item => console.log("要確認: ユーザーID " + item.userId + " ／ 最初の記録 " + format(item.firstRecord) + " ／ 先に登録した人たちの記録は " + format(item.earliestAbove) + " 以降"));
  console.log(candidates.length ? "要確認の数: " + candidates.length : "候補は見つかりませんでした（この方法で分からない場合もあります）");
}

// ===== パスワードの変更 =====
// ログイン中の本人が、今のパスワードを確認して変える。ほかの端末はログアウトになり、操作した端末はそのまま使える
function changePassword(ss, sheetUser, data) {
  const userId = cleanCell(data.userId);
  const currentPassword = data.currentPassword ? data.currentPassword.toString().trim() : "";
  // ログインでは前後の空白を除いて照合するので、保存するときも同じ形にする
  const newPassword = data.newPassword ? data.newPassword.toString().trim() : "";
  if (!sheetUser || sheetUser.getLastRow() <= 1) return createRes("error", "ユーザーが見つかりません");
  if (!currentPassword || !newPassword) return createRes("error", "今のパスワードと新しいパスワードを入力してください");

  // パスワードの総当たりに使えないよう、失敗はログインと合わせて数える
  const attemptKey = "login-attempt-" + normalizeUserId(userId);
  const failures = getAttemptCount(attemptKey);
  if (failures >= 10) return createRes("error", "試行回数が上限に達しました。10分後にもう一度お試しください");

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return createRes("error", "処理が混み合っています。少し待ってからもう一度お試しください");
  let email = "";
  let session = null;
  try {
    const rows = sheetUser.getDataRange().getValues();
    const index = rows.findIndex((row, i) => i > 0 && cleanCell(row[0]) === userId);
    if (index < 1 || rows[index][6] !== true) return createRes("error", "ユーザーが見つかりません");
    if (!verifyPassword(cleanCell(rows[index][1]), currentPassword)) {
      recordAttemptFailure(attemptKey, failures, 600);
      return createRes("error", "今のパスワードが間違っています");
    }
    clearAttemptFailures(attemptKey);
    if (newPassword.length > 128) return createRes("error", "パスワードは128文字以内にしてください");
    const passwordError = validatePasswordPolicy(newPassword);
    if (passwordError) return createRes("error", passwordError);
    if (newPassword === currentPassword) return createRes("error", "今とは違うパスワードにしてください");

    ensureUserSessionColumn(sheetUser);
    const version = Utilities.getUuid();
    sheetUser.getRange(index + 1, 2).setValue(hashPassword(newPassword));
    // 前に送った再設定用のリンクは使えなくする
    sheetUser.getRange(index + 1, 10).setValue("");
    sheetUser.getRange(index + 1, 11).setValue("");
    sheetUser.getRange(index + 1, 13).setValue(version);
    // ほかの端末に通知が届き続けないようにする（操作した端末は、画面側で登録し直す）
    USER_ID_RESET_SHEETS.forEach(([name, columns]) => deleteSheetRows(ss.getSheetByName(name), row => columns.some(column => cleanCell(row[column]) === userId)));
    email = cleanCell(rows[index][5]);
    session = { sessionToken: createUserSessionToken(userId, version) };
    if (userId === ADMIN_USER_ID) session.adminToken = createAdminSessionToken();
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }

  if (email) {
    try {
      sendAccountMail(email, "パスワードを変更しました", ["平工マッチングのパスワードが変更されました。ほかの端末はログアウトになります。"], { label: "ユーザID", value: userId }, ["心当たりがない場合は、ログイン画面の「ユーザID・パスワードを忘れたかた」からパスワードを再設定し、運営にも知らせてください。"]);
    } catch (mailError) {
      console.error("パスワードの変更：お知らせメールを送れませんでした", mailError);
    }
  }
  return createRes("success", session);
}

// ===== ユーザIDの変更 =====
// ログインに使うIDを変える。会話などの記録は新しいIDに引き継ぎ、前のIDはだれも使えないようにする
function changeUserId(ss, sheetUser, data) {
  const oldId = cleanCell(data.userId);
  const newId = cleanCell(data.newUserId);
  const password = data.password ? data.password.toString().trim() : "";
  if (oldId === ADMIN_USER_ID) return createRes("error", "管理者アカウントのIDは変更できません");
  if (!sheetUser || sheetUser.getLastRow() <= 1) return createRes("error", "ユーザーが見つかりません");
  if (!newId || !password) return createRes("error", "新しいユーザIDとパスワードを入力してください");
  if (!isSafeIdentifier(newId) || !isAllowedNewUserId(newId)) return createRes("error", USER_ID_RULE_MESSAGE);
  // 数字だけのIDは表で数値に変わることがあり、記号で始まるIDは数式とみなされることがある
  if (!/^[A-Za-z0-9]/.test(newId) || !/[A-Za-z]/.test(newId)) return createRes("error", "新しいユーザIDは英字を1文字以上含め、英字か数字で始めてください");
  if (normalizeUserId(newId) === normalizeUserId(oldId)) return createRes("error", "今のユーザIDと同じです（大文字と小文字の違いは区別されません）");
  if (normalizeUserId(newId) === ADMIN_USER_ID) return createRes("error", UNAVAILABLE_ID_MESSAGE);

  // パスワードの総当たりに使えないよう、失敗はログインと合わせて数える
  const attemptKey = "login-attempt-" + normalizeUserId(oldId);
  const failures = getAttemptCount(attemptKey);
  if (failures >= 10) return createRes("error", "試行回数が上限に達しました。10分後にもう一度お試しください");

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return createRes("error", "処理が混み合っています。少し待ってからもう一度お試しください");
  try {
    const rows = sheetUser.getDataRange().getValues();
    const index = rows.findIndex((row, i) => i > 0 && cleanCell(row[0]) === oldId);
    if (index < 1 || rows[index][6] !== true) return createRes("error", "ユーザーが見つかりません");
    if (!verifyPassword(cleanCell(rows[index][1]), password)) {
      recordAttemptFailure(attemptKey, failures, 600);
      return createRes("error", "パスワードが間違っています");
    }
    clearAttemptFailures(attemptKey);
    const waitDays = daysUntilIdChange(ss, oldId);
    if (waitDays > 0) return createRes("error", "ユーザIDの変更は" + ID_CHANGE_INTERVAL_DAYS + "日に1回までです。あと" + waitDays + "日で変更できます");
    const taken = rows.some((row, i) => i > 0 && normalizeUserId(row[0]) === normalizeUserId(newId));
    if (taken || isRetiredUserId(ss, newId) || hasPastUserData(ss, newId)) return createRes("error", UNAVAILABLE_ID_MESSAGE);

    const logSheet = getOrCreateSheet(ss, ID_CHANGE_LOG_SHEET, ID_CHANGE_LOG_HEADERS);
    logSheet.appendRow([new Date(), safeSheetText(oldId, 64), safeSheetText(newId, 64), "処理中"]);
    const logRow = logSheet.getLastRow();

    // 先に Firebase の会話を移す。1回の更新でまとめて行うので、失敗した場合は何も変わらない
    try {
      migrateFirebaseUser(oldId, newId);
    } catch (error) {
      console.error("IDの変更：Firebaseの会話を移せませんでした", error);
      logSheet.getRange(logRow, 4).setValue("失敗（変更なし）");
      return createRes("error", "会話の引き継ぎに失敗したため、変更を中止しました。時間をおいてもう一度お試しください");
    }
    try {
      renameUserIdInSheets(ss, oldId, newId);
      sheetUser.getRange(index + 1, 1).setValue(newId);
    } catch (error) {
      console.error("IDの変更：記録を書き換えられませんでした。元に戻します", error);
      let restored = true;
      try {
        renameUserIdInSheets(ss, newId, oldId);
        sheetUser.getRange(index + 1, 1).setValue(oldId);
        migrateFirebaseUser(newId, oldId);
      } catch (restoreError) {
        restored = false;
        console.error("IDの変更：元に戻せませんでした", restoreError);
      }
      logSheet.getRange(logRow, 4).setValue(restored ? "失敗（元に戻しました）" : "要確認（途中で失敗）");
      return createRes("error", restored ? "変更に失敗したため、元に戻しました。時間をおいてもう一度お試しください" : "変更の途中で失敗しました。運営にお問い合わせください");
    }

    USER_ID_RESET_SHEETS.forEach(([name, columns]) => deleteSheetRows(ss.getSheetByName(name), row => columns.some(column => cleanCell(row[column]) === oldId)));
    retireUserId(ss, oldId, "ID変更");
    // どの端末も新しいIDでログインし直してもらう。再設定用のリンクも無効にする
    ensureUserSessionColumn(sheetUser);
    sheetUser.getRange(index + 1, 10).setValue("");
    sheetUser.getRange(index + 1, 11).setValue("");
    sheetUser.getRange(index + 1, 13).setValue(Utilities.getUuid());
    CacheService.getScriptCache().put("revoked-user-" + oldId, "1", 21600);
    logSheet.getRange(logRow, 4).setValue("完了");

    // 本人が知らないうちに変えられた場合に気づけるよう、メールでも知らせる
    const email = cleanCell(rows[index][5]);
    if (email) {
      try {
        sendAccountMail(email, "ユーザIDを変更しました", ["平工マッチングのユーザIDが変更されました。次回からは新しいIDでログインしてください。", "変更前：" + oldId], { label: "新しいユーザID", value: newId }, ["心当たりがない場合は、ログイン画面のお問い合わせから運営に知らせてください。"]);
      } catch (mailError) {
        console.error("IDの変更：お知らせメールを送れませんでした", mailError);
      }
    }
    return createRes("success", { userId: newId });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function daysUntilIdChange(ss, userId) {
  const sheet = ss.getSheetByName(ID_CHANGE_LOG_SHEET);
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const latest = sheet.getRange(2, 1, sheet.getLastRow() - 1, ID_CHANGE_LOG_HEADERS.length).getValues()
    .filter(row => cleanCell(row[2]) === userId && row[3] === "完了")
    .reduce((max, row) => Math.max(max, new Date(row[0]).getTime() || 0), 0);
  const remaining = latest + ID_CHANGE_INTERVAL_DAYS * 86400000 - Date.now();
  return latest && remaining > 0 ? Math.ceil(remaining / 86400000) : 0;
}

// お知らせの宛先（IDの一覧）を書き換える。toId が空なら宛先から外す
function updateAnnouncementRecipients(ss, fromId, toId) {
  const sheet = ss.getSheetByName(ANNOUNCEMENT_SHEET);
  if (!sheet || sheet.getLastRow() <= 1 || sheet.getMaxColumns() < 8) return;
  sheet.getRange(2, 8, sheet.getLastRow() - 1, 1).getValues().forEach((row, i) => {
    const ids = parseAttachmentCell(row[0]).map(cleanCell);
    if (!ids.includes(fromId)) return;
    const next = ids.map(id => id === fromId ? toId : id).filter(Boolean);
    sheet.getRange(i + 2, 8).setValue(JSON.stringify(next));
  });
}

function renameUserIdInSheets(ss, fromId, toId) {
  updateAnnouncementRecipients(ss, fromId, toId);
  USER_ID_SHEETS.forEach(([name, columns]) => {
    const sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() <= 1) return;
    columns.forEach(column => {
      if (column >= sheet.getMaxColumns()) return;
      const cells = [];
      sheet.getRange(2, column + 1, sheet.getLastRow() - 1, 1).getValues().forEach((row, i) => {
        if (cleanCell(row[0]) === fromId) cells.push(String.fromCharCode(65 + column) + (i + 2));
      });
      // 変わるセルだけを書き換える
      if (cells.length) sheet.getRangeList(cells).setValue(toId);
    });
  });
}

// Firebase の会話は、IDから作る名前の場所に保存されているので、新しい場所へ移す。
// すべての書き換えを1回の更新にまとめるので、途中の状態にはならない
function migrateFirebaseUser(fromId, toId) {
  const token = getFirebaseAdminToken();
  if (!token) return;
  const fromUid = firebaseUserUid(fromId);
  const toUid = firebaseUserUid(toId);
  const isUid = value => /^u_[A-Za-z0-9_-]+$/.test(String(value || ""));
  const renamed = message => {
    const next = Object.assign({}, message);
    if (next.from === fromId) next.from = toId;
    if (next.to === fromId) next.to = toId;
    if (next.fromUid === fromUid) next.fromUid = toUid;
    if (next.toUid === fromUid) next.toUid = toUid;
    return next;
  };
  const inbox = firebaseDatabaseRequest(token, "get", "inbox/" + fromUid) || {};
  const hidden = firebaseDatabaseRequest(token, "get", "hidden/" + fromUid) || {};
  const updates = {};
  const partners = new Set(Object.keys(hidden).filter(isUid));
  const newInbox = {};
  Object.keys(inbox).forEach(key => {
    const message = inbox[key] || {};
    newInbox[key] = renamed(message);
    const partner = message.fromUid === fromUid ? message.toUid : message.fromUid;
    if (!isUid(partner) || partner === fromUid) return;
    partners.add(partner);
    updates["inbox/" + partner + "/" + key] = renamed(message);
  });
  partners.forEach(partner => {
    const oldPath = "chats/" + [fromUid, partner].sort().join("/");
    const conversation = firebaseDatabaseRequest(token, "get", oldPath);
    if (conversation) {
      const moved = {};
      Object.keys(conversation).forEach(key => { moved[key] = renamed(conversation[key]); });
      updates["chats/" + [toUid, partner].sort().join("/")] = moved;
      updates[oldPath] = null;
    }
    const partnerHidden = firebaseDatabaseRequest(token, "get", "hidden/" + partner + "/" + fromUid);
    if (partnerHidden) {
      updates["hidden/" + partner + "/" + toUid] = partnerHidden;
      updates["hidden/" + partner + "/" + fromUid] = null;
    }
  });
  if (Object.keys(inbox).length) {
    updates["inbox/" + toUid] = newInbox;
    updates["inbox/" + fromUid] = null;
  }
  if (Object.keys(hidden).length) {
    updates["hidden/" + toUid] = hidden;
    updates["hidden/" + fromUid] = null;
  }
  if (Object.keys(updates).length) firebaseDatabaseRequest(token, "patch", "", updates);
}

// ===== 募集からのメッセージ =====
// 募集カードから送った最初のメッセージは、本文の先頭にどの募集への連絡かが付いている
function parsePostReference(text) {
  const match = /^📌募集への返信「([^「」\n]{1,60})」\n([\s\S]*)$/.exec(String(text || ""));
  return match ? { snippet: match[1], body: match[2] } : null;
}

// ===== LINE の通知と、LINE からの返信 =====
function getLineWebhookToken() {
  return cleanCell(PropertiesService.getScriptProperties().getProperty("LINE_WEBHOOK_TOKEN"));
}

function lineReplyData(account, partner) {
  return "action=reply&account=" + encodeURIComponent(account) + "&partner=" + encodeURIComponent(partner);
}

function parseLineData(value) {
  const result = {};
  String(value || "").split("&").forEach(part => {
    const index = part.indexOf("=");
    if (index < 0) return;
    try { result[part.slice(0, index)] = decodeURIComponent(part.slice(index + 1)); } catch (error) { /* 壊れた値は使わない */ }
  });
  return result;
}

function notifyLineNewMessage(lineUserId, recipientId, senderId, senderName, messageText, imageCount) {
  const ref = parsePostReference(messageText);
  const heading = ref ? "📌【平工マッチング】あなたの募集にメッセージ" : "💬【平工マッチング】新着メッセージ";
  const body = ref ? "募集：" + ref.snippet + "\n\n" + senderName + " さん：\n「" + ref.body + "」" : senderName + " さんからメッセージが届きました：\n「" + (messageText || "画像が送信されました") + "」";
  const attachmentNotice = imageCount > 0 ? "\n（画像" + imageCount + "枚が添付されています）" : "";
  const extra = [];
  const data = lineReplyData(recipientId, senderId);
  // 返信の受け付けを設定してある場合だけ、ボタンを付ける
  if (getLineWebhookToken() && data.length <= 300) {
    const label = (senderName + " さんに返信できます").slice(0, 160);
    extra.push({ type: "template", altText: label, template: { type: "buttons", text: label, actions: [{ type: "postback", label: "返信する", data: data, displayText: "返信する" }] } });
  }
  sendLineNotification(lineUserId, heading + "\n\n" + body + attachmentNotice, extra);
}

function handleLineWebhook(e, ss, events) {
  const token = getLineWebhookToken();
  // 合言葉を設定している場合は、合言葉つきの URL に届いた通信だけを扱う（なりすましを防ぐ）
  if (token && !constantTimeEquals(cleanCell(e && e.parameter && e.parameter.token), token)) return createRes("error", "WEBHOOK_REJECTED");
  const userSheet = ss.getSheetByName("シート1");
  events.forEach(event => {
    try {
      handleLineEvent(ss, userSheet, event, Boolean(token));
    } catch (error) {
      console.error("LINEの処理に失敗しました", error);
    }
  });
  return createRes("success", events.length ? "LINE_WEBHOOK_PROCESSED" : "EMPTY_EVENT_OK");
}

// 有効な連携コードなら、その利用者と LINE を結び付ける
function tryLinkLineAccount(ss, userSheet, lineUserId, inputText) {
  const linkSheet = ss.getSheetByName("LINE連携");
  if (!linkSheet || linkSheet.getLastRow() <= 1 || !userSheet || userSheet.getLastRow() <= 1) return "";
  const rows = userSheet.getDataRange().getValues();
  const linkRows = linkSheet.getDataRange().getValues();
  const input = inputText.trim().toUpperCase();
  for (let i = linkRows.length - 1; i >= 1; i--) {
    const code = cleanCell(linkRows[i][1]).toUpperCase();
    const expiresAt = new Date(linkRows[i][2]).getTime();
    if (code !== input || cleanCell(linkRows[i][3]) !== "未使用" || !expiresAt || Date.now() > expiresAt) continue;
    const userId = cleanCell(linkRows[i][0]);
    const index = rows.findIndex((row, position) => position > 0 && cleanCell(row[0]) === userId);
    if (index < 0) continue;
    userSheet.getRange(index + 1, 12).setValue(lineUserId);
    linkSheet.getRange(i + 1, 4).setValue("使用済み");
    return getUserDisplayName(rows[index], userId);
  }
  return "";
}

function handleLineEvent(ss, userSheet, event, replyEnabled) {
  const lineUserId = cleanCell(event && event.source && event.source.userId);
  const replyToken = event && event.replyToken;
  if (!lineUserId) return;
  const isText = event.type === "message" && event.message && event.message.type === "text";

  if (isText) {
    const linkedName = tryLinkLineAccount(ss, userSheet, lineUserId, String(event.message.text || ""));
    if (linkedName) {
      replyLineMessage(replyToken, "✅ 【平工マッチング】LINE連携完了\n\n" + linkedName + " さんのアカウントとLINEの連携が成功しました！\n今後はメッセージが届いた際に通知をお届けします。" + (replyEnabled ? "\n通知の「返信する」ボタンから、LINEで返信できます。" : ""));
      return;
    }
  }

  const userRows = userSheet && userSheet.getLastRow() > 1 ? userSheet.getDataRange().getValues() : [];
  // 返信できるのは、LINE を連携していて、利用できる状態のアカウントだけ
  const accounts = userRows.slice(1).filter(row => cleanCell(row[11]) === lineUserId && row[6] === true);
  if (!replyEnabled || (event.source.type && event.source.type !== "user") || !accounts.length) {
    if (isText) replyLineMessage(replyToken, "⚠️ 有効な連携コードを確認できませんでした。\n\nサイトの「設定」で新しいLINE連携コードを発行し、10分以内に送信してください。");
    return;
  }

  const cache = CacheService.getScriptCache();
  const modeKey = "line-reply-" + lineUserId;
  if (event.type === "postback") {
    const data = parseLineData(event.postback && event.postback.data);
    if (data.action === "cancel") {
      cache.remove(modeKey);
      replyLineMessage(replyToken, "返信をやめました。");
      return;
    }
    if (data.action !== "reply") return;
    const account = accounts.find(row => cleanCell(row[0]) === data.account);
    const partner = account && findUserRow(userRows, data.partner);
    if (!account || !partner) {
      replyLineMessage(replyToken, "この相手には返信できません。サイトで確認してください。");
      return;
    }
    cache.put(modeKey, JSON.stringify({ account: data.account, partner: data.partner }), LINE_REPLY_SECONDS);
    replyLineMessage(replyToken, "✏️ " + getUserDisplayName(partner, data.partner) + " さんへの返信です。\n送りたい文章を、このトークに送ってください（10分以内）。", [lineQuickAction("やめる", "action=cancel")]);
    return;
  }

  if (event.type !== "message") return;
  if (!isText) {
    replyLineMessage(replyToken, "LINEから送れるのは文字のメッセージだけです。画像はサイトから送ってください。");
    return;
  }
  const text = String(event.message.text || "").trim();
  if (["終了", "やめる", "キャンセル"].includes(text)) {
    cache.remove(modeKey);
    replyLineMessage(replyToken, "返信をやめました。");
    return;
  }
  let target = null;
  try { target = JSON.parse(cache.get(modeKey) || "null"); } catch (error) { target = null; }
  if (!target || ["一覧", "返信"].includes(text)) {
    const choices = lineRecentPartners(ss, userRows, accounts);
    replyLineMessage(replyToken, choices.length
      ? "だれに返信するかを下のボタンから選んでください。\n（いま送った文章は、まだ届けていません）"
      : "返信できる相手がまだいません。サイトでチャットを始めてください。", choices);
    return;
  }
  const account = accounts.find(row => cleanCell(row[0]) === target.account);
  if (!account) {
    cache.remove(modeKey);
    replyLineMessage(replyToken, "連携の状態が変わったため、送れませんでした。");
    return;
  }
  const result = sendMessageFromLine(ss, userRows, account, target.partner, text, cleanCell(event.message.id));
  if (!result.ok) {
    replyLineMessage(replyToken, "⚠️ 送れませんでした：" + result.reason);
    return;
  }
  cache.put(modeKey, JSON.stringify(target), LINE_REPLY_SECONDS);
  replyLineMessage(replyToken, "✅ " + result.partnerName + " さんに送りました。\n続けて送れます（10分以内）。", [lineQuickAction("終了", "action=cancel"), lineQuickAction("相手を変える", "", "一覧")]);
}

function lineQuickAction(label, data, text) {
  return { type: "action", action: text ? { type: "message", label: label, text: text } : { type: "postback", label: label, data: data, displayText: label } };
}

// 最近やり取りした相手（シートと Firebase の両方）を、返信先の選択肢にする
function lineRecentPartners(ss, userRows, accounts) {
  const found = new Map();
  const chatSheet = ss.getSheetByName("チャット");
  const chatRows = chatSheet && chatSheet.getLastRow() > 1 ? getChatRows(chatSheet).slice(1) : [];
  const blockSheet = ss.getSheetByName("ブロック");
  let token = "";
  try { token = getFirebaseAdminToken(); } catch (error) { console.error("Firebaseの相手を取得できませんでした", error); }
  accounts.forEach(account => {
    const accountId = cleanCell(account[0]);
    const add = (partnerId, time) => {
      if (!partnerId || partnerId === accountId || isBlockedBetween(blockSheet, accountId, partnerId)) return;
      const key = accountId + "\n" + partnerId;
      if (!found.has(key) || found.get(key).time < time) found.set(key, { account: accountId, partner: partnerId, time: time });
    };
    chatRows.forEach(row => {
      const time = new Date(row[3]).getTime() || 0;
      if (cleanCell(row[0]) === accountId) add(cleanCell(row[1]), time);
      else if (cleanCell(row[1]) === accountId) add(cleanCell(row[0]), time);
    });
    if (!token) return;
    try {
      const inbox = firebaseDatabaseRequest(token, "get", "inbox/" + firebaseUserUid(accountId)) || {};
      Object.keys(inbox).forEach(key => {
        const message = inbox[key] || {};
        add(cleanCell(message.from) === accountId ? cleanCell(message.to) : cleanCell(message.from), Number(message.sentAt) || 0);
      });
    } catch (error) {
      console.error("Firebaseの相手を取得できませんでした", error);
    }
  });
  return Array.from(found.values()).sort((a, b) => b.time - a.time)
    .map(item => ({ item: item, row: findUserRow(userRows, item.partner), data: lineReplyData(item.account, item.partner) }))
    .filter(entry => entry.row && entry.row[6] === true && entry.data.length <= 300)
    .slice(0, LINE_PARTNER_CHOICES)
    .map(entry => lineQuickAction((getUserDisplayName(entry.row, entry.item.partner) || entry.item.partner).slice(0, 20), entry.data));
}

// LINE から送った文章を、サイトのチャットとして保存して相手に知らせる
function sendMessageFromLine(ss, userRows, senderRow, partnerId, rawText, lineMessageId) {
  const text = maskUnsafeChars(rawText);
  const fromUser = cleanCell(senderRow[0]);
  const recipientRow = findUserRow(userRows, partnerId);
  if (!recipientRow || recipientRow[6] !== true || cleanCell(recipientRow[0]) === fromUser) return { ok: false, reason: "相手のアカウントを利用できません" };
  const toUser = cleanCell(recipientRow[0]);
  if (!text || text.length > 2000) return { ok: false, reason: "文章は2000文字以内にしてください" };
  if (isBlockedBetween(ss.getSheetByName("ブロック"), fromUser, toUser)) return { ok: false, reason: "ブロック中の相手には送れません" };
  const sheetChat = ss.getSheetByName("チャット");
  if (!sheetChat) return { ok: false, reason: "チャットを保存できません" };
  const partnerName = getUserDisplayName(recipientRow, toUser);
  const requestId = "line-" + (/^[A-Za-z0-9]{1,60}$/.test(lineMessageId) ? lineMessageId : Utilities.getUuid());
  const cache = CacheService.getScriptCache();
  const rateKey = "line-send-" + normalizeUserId(fromUser);
  const sent = Number(cache.get(rateKey) || 0);
  if (sent >= LINE_SEND_LIMIT_PER_10_MIN) return { ok: false, reason: "短時間に送りすぎています。少し待ってください" };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, reason: "混み合っています。もう一度送ってください" };
  try {
    SpreadsheetApp.flush();
    ensureChatColumns(sheetChat);
    // LINE は同じ通信を送り直すことがあるので、二重に保存しない
    if (chatMessageExists(sheetChat, fromUser, requestId)) return { ok: true, partnerName: partnerName };
    const rowData = [fromUser, toUser, safeSheetText(text, 2000), new Date(), "unread", requestId, "active", "[]", ""];
    appendChatRow(sheetChat, rowData);
    const copy = ss.getSheetByName("chat-copy");
    if (copy) {
      try { ensureChatColumns(copy); appendChatRow(copy, rowData); } catch (error) { console.error("chat-copyへのバックアップ保存失敗", error); }
    }
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
  cache.put(rateKey, String(sent + 1), 600);

  const senderName = getUserDisplayName(senderRow, fromUser);
  const recipientLineId = cleanCell(recipientRow[11]);
  if (recipientLineId) notifyLineNewMessage(recipientLineId, toUser, fromUser, senderName, text, 0);
  sendAndroidPushNotification(ss, toUser, "平工マッチング：新着メッセージ", (senderName + " さんからメッセージが届きました：" + text).slice(0, 240), fromUser);
  sendWebPushNotification(ss, toUser, fromUser, senderName, false);
  return { ok: true, partnerName: partnerName };
}

// ===== 運営からのお知らせ =====
// 公開中のお知らせを新しい順に返す
function readAnnouncements(ss) {
  const sheet = ss.getSheetByName(ANNOUNCEMENT_SHEET);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, ANNOUNCEMENT_HEADERS.length).getValues()
    .filter(row => cleanCell(row[0]) && cleanCell(row[4]) === "公開")
    .map(row => ({ id: cleanCell(row[0]), time: new Date(row[1]).getTime() || 0, title: cleanCell(row[2]), body: cleanCell(row[3]), audience: [ANNOUNCEMENT_TEACHERS, ANNOUNCEMENT_SELECTED].includes(cleanCell(row[5])) ? cleanCell(row[5]) : "全員", images: parseAttachmentCell(row[6]), recipients: parseAttachmentCell(row[7]).map(cleanCell) }))
    .sort((a, b) => b.time - a.time);
}

// 画像はチャットと同じフォルダに保存し、URL を知っている人が見られるようにする
function saveAnnouncementImages(images) {
  const urls = saveChatAttachments(images, "news");
  if (urls.length !== images.length) {
    deleteChatAttachmentUrls(urls);
    throw new Error("画像を保存できませんでした");
  }
  urls.forEach(url => {
    try {
      const id = decodeURIComponent(url.match(/[?&]id=([^&]+)/)[1]);
      DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (error) {
      console.error("お知らせの画像を共有できませんでした（フォルダの共有設定を確認してください）", error);
    }
  });
  return urls;
}

function getAnnouncementReadTime(ss, userId) {
  const sheet = ss.getSheetByName(ANNOUNCEMENT_READ_SHEET);
  if (!userId || !sheet || sheet.getLastRow() <= 1) return 0;
  const row = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues().find(item => cleanCell(item[0]) === userId);
  return row ? Number(row[1]) || 0 : 0;
}

function saveAnnouncementReadTime(ss, userId, time) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return false;
  try {
    const sheet = getOrCreateSheet(ss, ANNOUNCEMENT_READ_SHEET, ["UserID", "読んだお知らせの時刻"]);
    const count = sheet.getLastRow() - 1;
    const rows = count > 0 ? sheet.getRange(2, 1, count, 2).getValues() : [];
    const index = rows.findIndex(row => cleanCell(row[0]) === userId);
    if (index < 0) sheet.appendRow([safeSheetText(userId, 64), time]);
    else if (time > (Number(rows[index][1]) || 0)) sheet.getRange(index + 2, 2).setValue(time);
    return true;
  } finally {
    lock.releaseLock();
  }
}

// ===== 管理者の会話閲覧 =====
// シート（画像つきや予備の送信）、控え（取り消し前の本文や削除されたアカウントの分）、Firebase（文字の送信）をまとめる
function readConversationForAdmin(ss, userA, userB) {
  const isPair = (from, to) => (from === userA && to === userB) || (from === userB && to === userA);
  const messages = new Map();
  const readRows = name => {
    const sheet = ss.getSheetByName(name);
    return sheet && sheet.getLastRow() > 1 ? getChatRows(sheet).slice(1).filter(row => isPair(cleanCell(row[0]), cleanCell(row[1]))) : [];
  };
  const keyOf = (from, messageId, time) => from + "\n" + (messageId || "time-" + time);
  const fromRow = row => ({
    from: cleanCell(row[0]), text: String(row[2] || ""), sentAt: new Date(row[3]).getTime() || 0,
    isUnsent: row[6] === "unsent", originalText: "", onlyInBackup: false, attachments: parseAttachmentCell(row[7])
  });

  readRows("チャット").forEach(row => {
    const message = fromRow(row);
    messages.set(keyOf(message.from, cleanCell(row[5]), message.sentAt), message);
  });
  readRows("chat-copy").forEach(row => {
    const copy = fromRow(row);
    const key = keyOf(copy.from, cleanCell(row[5]), copy.sentAt);
    const live = messages.get(key);
    if (!live) {
      copy.onlyInBackup = true;
      messages.set(key, copy);
    } else if (live.isUnsent) {
      live.originalText = copy.text;
    }
  });

  let firebaseStatus = "ok";
  try {
    const token = getFirebaseAdminToken();
    if (!token) {
      firebaseStatus = "unset";
    } else {
      const path = "chats/" + [firebaseUserUid(userA), firebaseUserUid(userB)].sort().join("/");
      const stored = firebaseDatabaseRequest(token, "get", path) || {};
      Object.keys(stored).forEach(storedKey => {
        const value = stored[storedKey] || {};
        const from = cleanCell(value.from);
        if (from !== userA && from !== userB) return;
        const sentAt = Number(value.sentAt) || 0;
        // Firebaseの応答が遅いと同じメッセージがシートにも保存されるので、二重に出さない
        const key = keyOf(from, cleanCell(value.messageId) || storedKey, sentAt);
        if (messages.has(key) && !messages.get(key).onlyInBackup) return;
        messages.set(key, { from: from, text: String(value.text || ""), sentAt: sentAt, isUnsent: value.isUnsent === true, originalText: "", onlyInBackup: false, attachments: [] });
      });
    }
  } catch (error) {
    console.error("Firebaseの会話を取得できませんでした", error);
    firebaseStatus = "failed";
  }

  const sorted = Array.from(messages.values()).sort((a, b) => a.sentAt - b.sentAt);
  return { userA: userA, userB: userB, messages: sorted.slice(-VIEW_MESSAGE_LIMIT), total: sorted.length, firebase: firebaseStatus };
}

// ===== クイックリアクション =====
// 同じ人が同じ相手に同じリアクションを送り直した場合は、行を増やさず日時を新しくする
function saveReaction(ss, fromUser, toUser, reaction) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return false;
  try {
    const sheet = getOrCreateSheet(ss, REACTION_SHEET, REACTION_HEADERS);
    const now = new Date();
    const count = sheet.getLastRow() - 1;
    if (count > 0) {
      const rows = sheet.getRange(2, 1, count, REACTION_HEADERS.length).getValues();
      const index = rows.findIndex(row => cleanCell(row[1]) === fromUser && cleanCell(row[2]) === toUser && cleanCell(row[3]) === reaction);
      if (index >= 0) {
        sheet.getRange(index + 2, 5, 1, 2).setValues([[now, "unread"]]);
        return true;
      }
      if (now.getTime() - new Date(rows[0][4]).getTime() > REACTION_KEEP_DAYS * 86400000) sheet.deleteRow(2);
    }
    sheet.appendRow([Utilities.getUuid(), safeSheetText(fromUser, 128), safeSheetText(toUser, 128), reaction, now, "unread"]);
    return true;
  } finally {
    lock.releaseLock();
  }
}

// 受け取ったリアクションを新しい順に返す
function readReceivedReactions(ss, userId, blockedPartners) {
  const sheet = ss.getSheetByName(REACTION_SHEET);
  if (!userId || !sheet || sheet.getLastRow() <= 1) return [];
  const oldest = Date.now() - REACTION_SHOW_DAYS * 86400000;
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, REACTION_HEADERS.length).getValues()
    .filter(row => cleanCell(row[2]) === userId && !blockedPartners.has(cleanCell(row[1])))
    .map(row => ({ id: cleanCell(row[0]), from: cleanCell(row[1]), reaction: cleanCell(row[3]), time: new Date(row[4]).getTime(), unread: row[5] === "unread" }))
    .filter(item => item.time >= oldest)
    .sort((a, b) => b.time - a.time);
}

function summarizeReactions(ss, userId, sheetBlock, sheetUser) {
  const items = readReceivedReactions(ss, userId, getBlockedPartnerIds(sheetBlock, userId));
  const latest = items.find(item => item.unread);
  let latestUnread = null;
  if (latest) {
    const userRows = sheetUser && sheetUser.getLastRow() > 0 ? sheetUser.getDataRange().getValues() : [];
    latestUnread = { fromName: getUserDisplayName(findUserRow(userRows, latest.from), latest.from), reaction: latest.reaction, time: latest.time };
  }
  return { unread: items.filter(item => item.unread).length, latestTime: items.length ? items[0].time : 0, latest: latestUnread };
}

// ===== ブラウザ（スマホのホーム画面に追加したサイトを含む）へのプッシュ通知 =====
// サイトの通知先は Firebase チャットと同じプロジェクトで作られるため、FIREBASE_SERVICE_ACCOUNT_JSON を使う
function getWebPushServiceAccount() {
  const raw = PropertiesService.getScriptProperties().getProperty("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!raw) return null;
  try {
    const account = JSON.parse(raw);
    const projectId = cleanCell(account.project_id);
    const clientEmail = cleanCell(account.client_email);
    const privateKey = String(account.private_key || "").replace(/\\n/g, "\n");
    if (!projectId || !clientEmail || !privateKey) return null;
    return { projectId: projectId, clientEmail: clientEmail, privateKey: privateKey };
  } catch (error) {
    console.error("FIREBASE_SERVICE_ACCOUNT_JSONの解析に失敗しました", error);
    return null;
  }
}

// 通知の失敗でメッセージの送信が失敗にならないよう、エラーは記録するだけにする。
// ロック画面に内容が出ないように、通知には送り主の名前だけを入れる
function sendWebPushNotification(ss, toUserId, fromUserId, senderName, aboutPost) {
  try {
    const deviceSheet = ss.getSheetByName(WEB_PUSH_SHEET);
    if (!deviceSheet || deviceSheet.getLastRow() <= 1) return;
    const rows = deviceSheet.getRange(2, 1, deviceSheet.getLastRow() - 1, 5).getValues();
    const targets = rows.filter(row => cleanCell(row[0]) === cleanCell(toUserId) && cleanCell(row[1]) && cleanCell(row[4]) !== "無効");
    if (targets.length === 0) return;
    const account = getWebPushServiceAccount();
    if (!account) { console.error("Web通知：FIREBASE_SERVICE_ACCOUNT_JSONがありません"); return; }
    const accessToken = getFcmAccessToken(account, "web-push-access-token");
    if (!accessToken) return;
    const endpoint = "https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(account.projectId) + "/messages:send";
    const content = {
      title: "平工マッチング",
      body: (cleanCell(senderName) || "ほかのユーザー").slice(0, 60) + (aboutPost ? " さんがあなたの募集にメッセージを送りました" : " さんからメッセージが届きました"),
      url: "chat.html#from=" + encodeURIComponent(cleanCell(fromUserId)),
      tag: "chat-" + base64UrlEncode(cleanCell(fromUserId)).slice(0, 80)
    };
    targets.slice(-5).forEach(row => {
      const response = UrlFetchApp.fetch(endpoint, {
        method: "post",
        contentType: "application/json",
        headers: { Authorization: "Bearer " + accessToken },
        payload: JSON.stringify({ message: { token: cleanCell(row[1]), data: content, webpush: { headers: { Urgency: "high", TTL: "86400" } } } }),
        muteHttpExceptions: true
      });
      const code = response.getResponseCode();
      if (code >= 200 && code < 300) return;
      const responseText = response.getContentText();
      console.error("Web通知の送信失敗", code, responseText.slice(0, 500));
      if (code === 404 || /UNREGISTERED/.test(responseText)) markAndroidDeviceTokenInvalid(deviceSheet, row[1]);
    });
  } catch (error) {
    console.error("Web通知の送信エラー", error);
  }
}

function sendAndroidPushNotification(ss, toUserId, title, body, chatTargetUserId) {
  const account = getFcmServiceAccount();
  if (!account) {
    recordAndroidPushLog(ss, toUserId, "設定不足", "FCM_SERVICE_ACCOUNT_JSONまたはFCM設定プロパティがありません");
    return;
  }
  const deviceSheet = ss.getSheetByName("Android通知");
  if (!deviceSheet || deviceSheet.getLastRow() <= 1) {
    recordAndroidPushLog(ss, toUserId, "送信先なし", "Android通知シートに端末登録がありません");
    return;
  }
  const accessToken = getFcmAccessToken(account);
  if (!accessToken) {
    recordAndroidPushLog(ss, toUserId, "認証失敗", "FCMアクセストークンを取得できませんでした");
    return;
  }

  const rows = deviceSheet.getRange(2, 1, deviceSheet.getLastRow() - 1, 5).getValues();
  const targets = rows.filter(row => cleanCell(row[0]) === cleanCell(toUserId) && cleanCell(row[1]) && cleanCell(row[4]) !== "無効");
  if (targets.length === 0) {
    recordAndroidPushLog(ss, toUserId, "送信先なし", "対象UserIDの有効なFCMトークンがありません");
    return;
  }
  const endpoint = "https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(account.projectId) + "/messages:send";
  targets.forEach(row => {
    const payload = {
      message: {
        token: cleanCell(row[1]),
        notification: {
          title: cleanCell(title).slice(0, 100),
          body: cleanCell(body).slice(0, 240)
        },
        data: {
          type: "chat_message",
          title: cleanCell(title).slice(0, 100),
          body: cleanCell(body).slice(0, 240),
          openChat: "true",
          chatTargetUserId: cleanCell(chatTargetUserId)
        },
        android: { priority: "HIGH" }
      }
    };
    try {
      const response = UrlFetchApp.fetch(endpoint, {
        method: "post",
        contentType: "application/json",
        headers: { Authorization: "Bearer " + accessToken },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      const code = response.getResponseCode();
      if (code < 200 || code >= 300) {
        const responseText = response.getContentText();
        console.error("FCM通知送信失敗", code, responseText.slice(0, 500));
        recordAndroidPushLog(ss, toUserId, "送信失敗", `${code}: ${responseText.slice(0, 500)}`);
        if (/UNREGISTERED|INVALID_ARGUMENT/.test(responseText)) markAndroidDeviceTokenInvalid(deviceSheet, row[1]);
      } else {
        recordAndroidPushLog(ss, toUserId, "送信成功", `HTTP ${code}`);
      }
    } catch (error) {
      console.error("FCM通知送信エラー", error);
      recordAndroidPushLog(ss, toUserId, "送信エラー", String(error && error.message ? error.message : error).slice(0, 500));
    }
  });
}

function recordAndroidPushLog(ss, toUserId, status, detail) {
  try {
    const logSheet = getOrCreateSheet(ss, "Android通知ログ", ["記録日時", "対象UserID", "結果", "詳細"]);
    logSheet.appendRow([new Date(), safeSheetText(toUserId, 128), safeSheetText(status, 32), safeSheetText(detail, 1000)]);
  } catch (error) {
    console.error("Android通知ログの記録失敗", error);
  }
}

function markAndroidDeviceTokenInvalid(deviceSheet, fcmToken) {
  if (!deviceSheet || deviceSheet.getLastRow() <= 1) return;
  const tokens = deviceSheet.getRange(2, 2, deviceSheet.getLastRow() - 1, 1).getValues();
  const index = tokens.findIndex(row => cleanCell(row[0]) === cleanCell(fcmToken));
  if (index >= 0) deviceSheet.getRange(index + 2, 5).setValue("無効");
}

function revokeAndroidDeviceToken(deviceSheet, userId, fcmToken) {
  const rows = deviceSheet.getRange(2, 1, deviceSheet.getLastRow() - 1, 5).getValues();
  rows.forEach((row, index) => {
    if (cleanCell(row[0]) === cleanCell(userId) && cleanCell(row[1]) === cleanCell(fcmToken)) {
      deviceSheet.getRange(index + 2, 5).setValue("無効");
    }
  });
}

function sendLineNotification(toUserId, messageText, extraMessages) {
  if (!LINE_ACCESS_TOKEN || LINE_ACCESS_TOKEN.includes("ここに")) return;

  const url = "https://api.line.me/v2/bot/message/push";

  const payload = {
    to: toUserId,
    messages: [
      {
        type: "text",
        text: messageText
      }
    ].concat(extraMessages || [])
  };

  const options = {
    method: "post",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + LINE_ACCESS_TOKEN
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  try {
    UrlFetchApp.fetch(url, options);
  } catch (e) {
    console.error("LINE通知エラー:", e);
  }
}

function replyLineMessage(replyToken, messageText, quickReplyItems) {
  if (!LINE_ACCESS_TOKEN || !replyToken) {
    console.log("エラー: アクセストークンまたはreplyTokenがありません");
    return;
  }

  const url = "https://api.line.me/v2/bot/message/reply";

  const payload = {
    replyToken: replyToken,
    messages: [
      Object.assign({ type: "text", text: messageText }, quickReplyItems && quickReplyItems.length ? { quickReply: { items: quickReplyItems } } : {})
    ]
  };

  const options = {
    method: "post",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + LINE_ACCESS_TOKEN
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  try {
    const response = UrlFetchApp.fetch(url, options);
    console.log("LINE APIレスポンスコード: " + response.getResponseCode());
    console.log("LINE APIレスポンス内容: " + response.getContentText());
  } catch (e) {
    console.error("LINE返信エラー:", e);
  }
}
