// Ported verbatim from the desktop app's electron/anthropic.ts (buildPrompt and the
// per-stage builders). Only fixes: B5 (ROI keys + descriptions), B6 (stage-2 notes keys
// are read as-is), B12 (checklist count from checklist_items), and the שילוב primary-track line.

const ROI_ROWS = [
  ['פגישות', 'meetings'],
  ['תפעול', 'ops'],
  ['מיילים', 'email'],
  ['טבלאות', 'sheets'],
  ['משימות ידניות', 'manual'],
  ['משימה ספציפית', 'specific'],
]

function roiLines(stageData, scaleData) {
  return ROI_ROWS.map(
    ([label, cat]) =>
      `- ${label}: ${stageData[`roi_${cat}_hours`] || '0'} שע' | חשיבות ${scaleData[`roi_${cat}_imp`] || '0'}/5 | פוטנציאל ${scaleData[`roi_${cat}_pot`] || '0'}/5 | תיאור: ${stageData[`roi_${cat}_desc`] || ''}`,
  ).join('\n')
}

export function buildPrompt(stage, clientName, businessName, stageData, scaleData) {
  switch (stage) {
    case 1:
      return buildStage1Prompt(clientName, businessName, stageData, scaleData)
    case 2:
      return buildStage2Prompt(clientName, businessName, stageData)
    case 4:
      return buildSpecPrompt(clientName, businessName, stageData)
    case 5:
      return buildDeliveryPrompt(clientName, businessName, stageData)
    default:
      throw new Error(`Invalid stage: ${stage}`)
  }
}

function buildStage1Prompt(clientName, businessName, stageData, scaleData) {
  return `אתה יועץ AI עסקי של Bizz AI. קיבלתי את הנתונים הבאים משיחת היכרות עם לקוח בשם ${clientName} מעסק "${businessName}".

נתוני העסק:
- תיאור: ${stageData.biz_desc || 'לא צוין'}
- וותק: ${stageData.biz_age || 'לא צוין'}
- יום טיפוסי: ${stageData.biz_day || 'לא צוין'}
- צוות: ${stageData.team_structure || 'לא צוין'}
- אתגר מרכזי: ${stageData.main_challenge || 'לא צוין'}

פגישות ושיחות:
- סוגים: ${stageData.meeting_types || 'לא צוין'}
- פורמט: ${stageData.meeting_format || 'לא צוין'}
- מידע רגיש: ${stageData.meeting_sensitive || 'לא צוין'}
- מה קורה אחרי: ${stageData.meeting_post || 'לא צוין'}
- כמות/שבוע: ${stageData.meeting_count || 'לא צוין'}
- זמן סיכום/שבוע: ${stageData.meeting_time_weekly || 'לא צוין'}
- חשיבות לשיפור: ${scaleData.scale_meetings || 'לא דורג'}/5

סביבת עבודה:
- כלים: ${stageData.tools_daily || 'לא צוין'}
- משתמש גוגל ארגוני: ${stageData.google_workspace_user || 'לא צוין'}
- שימוש AI: ${stageData.ai_subscription || 'לא צוין'}
- פיזור מידע: ${stageData.data_scatter || 'לא צוין'}
- שעות מיילים/קבצים: ${stageData.email_sheets_hours || 'לא צוין'}
- חשיבות לייעול: ${scaleData.scale_tools || 'לא דורג'}/5

תהליכים:
- חוזרים: ${stageData.recurring_processes || 'לא צוין'}
- כבדים: ${stageData.heavy_processes || 'לא צוין'}
- טריגרים: ${stageData.process_triggers || 'לא צוין'}
- שעות אדמין: ${stageData.ops_hours_weekly || 'לא צוין'}
- חשיבות: ${scaleData.scale_ops || 'לא דורג'}/5

משימה כבדה:
- תיאור: ${stageData.heavy_task_desc || 'לא צוין'}
- סוג: ${stageData.heavy_task_type || 'לא צוין'}
- תדירות: ${stageData.heavy_task_frequency || 'לא צוין'}
- חשיבות: ${scaleData.scale_task || 'לא דורג'}/5

טבלת ROI שבועית:
${roiLines(stageData, scaleData)}

מוכנות ושיתוף פעולה:
- נוחות דיגיטלית: ${scaleData.scale_digital_comfort || 'לא דורג'}/5
- מידע רגיש: ${stageData.sensitive_data || 'לא צוין'}
- חששות: ${stageData.dont_happen || 'לא צוין'}

צור מסמך סיכום שיחת היכרות מקצועי הכולל:
1. תקציר מנהלים (3–5 משפטים על העסק וממצאים מרכזיים)
2. ממצאים לפי תחום (פגישות / כלים / תהליכים / משימות)
3. טבלת ROI מסודרת (פורמט טבלאי ברור)
4. המלצות ראשוניות ונקודות לבירור נוסף
5. צעדים הבאים

כתוב בעברית תקנית, מקצועי ותמציתי. ללא כותרות מיותרות. המסמך מיועד לשימוש פנימי של היועץ.`
}

function buildStage2Prompt(clientName, businessName, stageData) {
  const primaryTrackLine =
    stageData.solution_choice === 'שילוב'
      ? `\n- מסלול עיקרי (בשילוב): ${stageData.primary_track || ''}`
      : ''

  return `אתה יועץ AI עסקי. צור מסמך המלצה לבחירת פתרון עבור ${clientName} (${businessName}).

נתוני סינון:
- Timeless: ${stageData.timeless_eligibility || 'לא הוערך'} - ${stageData.timeless_notes || ''}
- GWS Automations: ${stageData.gws_eligibility || 'לא הוערך'} - ${stageData.gws_notes || ''}
- Agent/App: ${stageData.agent_eligibility || 'לא הוערך'} - ${stageData.agent_notes || ''}

הפתרון שנבחר: ${stageData.solution_choice || 'לא נבחר'}${primaryTrackLine}
נימוק הבחירה: ${stageData.choice_reason || 'לא צוין'}
דרישות מהלקוח: ${stageData.client_requirements || 'לא צוין'}

צור מסמך הכולל:
1. סינון לפי תנאי סף (מה נשלל ולמה)
2. ניתוח השוואתי של הפתרונות שנותרו
3. נימוק מפורט לפתרון שנבחר
4. ROI משוער (שעות חיסכון שבועיות צפויות)
5. תנאים להתחלת עבודה + לוח זמנים כללי

כתוב בעברית מקצועית, תמציתי וברור.`
}

function buildSpecPrompt(clientName, businessName, stageData) {
  const track = stageData.active_track || 'timeless'

  if (track === 'timeless') {
    return buildTimelessSpecPrompt(clientName, businessName, stageData)
  } else if (track === 'gws') {
    return buildGWSSpecPrompt(clientName, businessName, stageData)
  } else {
    return buildAgentSpecPrompt(clientName, businessName, stageData)
  }
}

function buildTimelessSpecPrompt(clientName, businessName, stageData) {
  return `אתה יועץ AI. צור מסמך אפיון מפורט ל-Timeless עבור ${clientName} (${businessName}).

מיפוי פגישות:
- סוגי פגישות: ${stageData.tl_meeting_types || 'לא צוין'}
- טריגר: ${stageData.tl_trigger || 'לא צוין'}
- פילטר: ${stageData.tl_filter || 'לא צוין'}
- אישור אנושי: ${stageData.tl_approval || 'לא צוין'}

הגדרת פלטים:
- מבנה סיכום: ${stageData.tl_summary_structure || 'לא צוין'}
- פורמט פולואפ: ${stageData.tl_followup_format || 'לא צוין'}
- הגדרת משימות: ${stageData.tl_tasks_definition || 'לא צוין'}
- תובנות: ${stageData.tl_insights || 'לא צוין'}
- טון ושפה: ${stageData.tl_tone || 'לא צוין'}

אינטגרציות:
- פעולות אוטומטיות: ${stageData.tl_actions || 'לא צוין'}
- כלים מעורבים: ${stageData.tl_tools || 'לא צוין'}
- KPIs: ${stageData.tl_kpis || 'לא צוין'}
- גבולות: ${stageData.tl_limits || 'לא צוין'}

צור מסמך אפיון הכולל:
1. סקירה כללית
2. זרימת עבודה (Trigger → Processing → Outputs)
3. פירוט כל פלט + מבנה
4. פעולות אוטומטיות ואינטגרציות
5. KPIs וגבולות גזרה
6. הצעת פיילוט

כתוב בעברית מקצועית.`
}

function buildGWSSpecPrompt(clientName, businessName, stageData) {
  return `אתה יועץ AI. צור מסמך אפיון מפורט ל-Google Workspace Automations עבור ${clientName} (${businessName}).

מודל נתונים:
- מקור האמת: ${stageData.gws_source_of_truth || 'לא צוין'}
- ישויות עיקריות: ${stageData.gws_entities || 'לא צוין'}
- מבנה טבלאות: ${stageData.gws_schema || 'לא צוין'}

זרימת עבודה:
- טריגר: ${stageData.gws_trigger || 'לא צוין'}
- תנאי TRUE/FALSE: ${stageData.gws_true_false || 'לא צוין'}
- שלבים: ${stageData.gws_workflow_steps || 'לא צוין'}
- פעולות: ${stageData.gws_actions || 'לא צוין'}
- פלטים: ${stageData.gws_outputs || 'לא צוין'}
- תהליך אישור: ${stageData.gws_approval_flow || 'לא צוין'}

AppSheet:
- נדרש: ${stageData.gws_appsheet_needed || 'לא צוין'}
- מסכים: ${stageData.gws_views || 'לא צוין'}
- כפתורי פעולה: ${stageData.gws_action_buttons || 'לא צוין'}
- הרשאות: ${stageData.gws_roles || 'לא צוין'}

צור מסמך אפיון הכולל:
1. תיאור התהליך
2. מודל נתונים
3. תרשים זרימה (Trigger → Steps → Outputs)
4. פירוט פעולות לכל שלב
5. AppSheet (אם רלוונטי)
6. תרחישי בדיקה

כתוב בעברית מקצועית.`
}

function buildAgentSpecPrompt(clientName, businessName, stageData) {
  return `אתה יועץ AI. צור מסמך אפיון מפורט ל-Agent/App עבור ${clientName} (${businessName}).

הגדרת הפתרון:
- סוג: ${stageData.agent_type || 'לא צוין'}
- פעולה מרכזית: ${stageData.ag_main_action || 'לא צוין'}
- קונטקסט משתמש: ${stageData.ag_user_context || 'לא צוין'}
- KPIs ואסון: ${stageData.ag_kpis || 'לא צוין'}

קלט, פלט וטון:
- קלטים: ${stageData.ag_inputs || 'לא צוין'}
- פלטים: ${stageData.ag_outputs || 'לא צוין'}
- טון ו-DNA: ${stageData.ag_tone_dna || 'לא צוין'}
- קבועים ומשתנים: ${stageData.ag_constants_vars || 'לא צוין'}
- גבולות גזרה: ${stageData.ag_limits || 'לא צוין'}

דוגמאות וחומרים:
- דוגמאות מוצלחות: ${stageData.ag_good_examples || 'לא צוין'}
- חומרי גלם: ${stageData.ag_raw_materials || 'לא צוין'}
- מקרי קצה: ${stageData.ag_edge_cases || 'לא צוין'}

צור מסמך אפיון הכולל:
1. הגדרת הפתרון ומטרה
2. **System Instructions מלאות** (כתובות בגוף ראשון לסוכן)
3. מבנה קלט/פלט עם דוגמאות
4. טון ורשימת מילים מורשות/אסורות
5. גבולות גזרה
6. KPIs ומנגנון שיפור

כתוב בעברית מקצועית.`
}

function countChecklistItems(raw) {
  try {
    const items = JSON.parse(raw || '[]')
    return Array.isArray(items) ? items.length : 0
  } catch {
    return 0
  }
}

function buildDeliveryPrompt(clientName, businessName, stageData) {
  const checklistComplete = countChecklistItems(stageData.checklist_items)
  const checklistTotal = 15

  return `אתה יועץ AI. צור מסמך מסירה רשמי ללקוח עבור ${clientName} (${businessName}).

סטטוס:
- פריטים שהושלמו: ${checklistComplete}/${checklistTotal}
- מה הושג: ${stageData.delivery_achieved || 'לא צוין'}
- פוטנציאל עתידי: ${stageData.delivery_future || 'לא צוין'}
- תאריך מעקב: ${stageData.delivery_checkin_date || 'לא צוין'}

צור מסמך מסירה רשמי הכולל:
1. כותרת + תאריך + שמות
2. סיכום הפרויקט
3. מה הלקוח קיבל
4. איך להמשיך לעבוד עצמאית
5. פוטנציאל הרחבה
6. פרטי מעקב

כתוב בעברית רשמית, מקצועית ולקוחית.`
}

/**
 * Map an Anthropic SDK error to { status, error } for the HTTP response.
 * Upstream failures return 502 (the caller's session is fine), except 429 → 429.
 */
export function mapAnthropicError(err) {
  const upstream = typeof err?.status === 'number' ? err.status : undefined
  if (upstream === 401) return { status: 502, error: 'מפתח API לא תקין. בדוק את ההגדרות.' }
  if (upstream === 429) return { status: 429, error: 'חריגה ממגבלת הקצב. נסה שוב בעוד מספר רגעים.' }
  if (upstream !== undefined && upstream >= 500) {
    return { status: 502, error: 'שגיאה בשירות Anthropic. נסה שוב מאוחר יותר.' }
  }
  return { status: 502, error: `יצירת המסמך נכשלה: ${err?.message ?? ''}` }
}
