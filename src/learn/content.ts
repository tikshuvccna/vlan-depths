/**
 * Lessons of the tower (units 9 and 10 of the quiz-games series, lessons 30-35). Facts follow the book "שער לרשת" 2.3 and the
 * lessons in quiz-games. Each step teaches first (short text, key-idea box, interactive picture) and then checks.
 */
export interface Check { q: string; options: string[]; correct: number; explain: string }
export interface Step { title: string; text: string[]; bullets?: string[]; widget: string; check: Check }
export interface Lesson { id: string; num: number; title: string; gameName: string; floorTitle: string; steps: Step[]; quiz: Check[]; pass: number }

import {chapters} from './chapters';
export const LESSONS: Record<string, Lesson> = {
  ...chapters,
  l30: {
    id: 'l30', num: 30, title: 'VLAN: רשתות וירטואליות', gameName: 'צובעים את הקומה', floorTitle: 'קומת האפור', pass: 6,
    steps: [
      {
        title: 'הבעיה: רשת אחת שכולם שומעים בה',
        text: ['במתג רגיל כל הפורטים שייכים לאותה רשת. כשמחשב צועק לכולם (Broadcast), המסגרת יוצאת מכל פורט ומגיעה לכל המחשבים. בבניין של 200 מחשבים זה המון רעש.', 'לחצו על "שידור" וראו מי שומע. כך נראה אזור Broadcast אחד גדול.'],
        bullets: ['מתג בלי הגדרות = אזור Broadcast אחד', 'Broadcast יוצא מכל פורט, ולכן אזור גדול הוא רועש ופחות בטוח'],
        widget: 'flat',
        check: { q: 'מה קורה כשמחשב אחד שולח Broadcast במתג רגיל?', options: ['רק המחשב הקרוב ביותר שומע', 'כל המחשבים באותה רשת שומעים', 'רק הנתב שומע'], correct: 1, explain: 'Broadcast מגיע לכל המחשבים באזור ה-Broadcast, וזה כל המתג.' },
      },
      {
        title: 'מהו VLAN?',
        text: ['VLAN היא רשת מקומית וירטואלית (Virtual LAN). מחלקים את הפורטים של אותו מתג לקבוצות, וכל קבוצה היא רשת נפרדת, כאילו לכל קבוצה יש מתג משלה.', 'כל VLAN היא אזור Broadcast נפרד, ולרוב גם רשת IP נפרדת. עכשיו הפעילו את הצבעים ושלחו שוב.'],
        bullets: ['VLAN = קבוצת פורטים ברשת נפרדת על אותו מתג', 'כל VLAN = אזור Broadcast נפרד ורשת IP נפרדת', 'ההשתייכות נקבעת לכל פורט'],
        widget: 'colors',
        check: { q: 'מחשב ב-VLAN 10 שולח Broadcast. מי שומע?', options: ['כל המחשבים במתג', 'רק מחשבים ב-VLAN 10', 'רק מחשבים ב-VLAN אחר'], correct: 1, explain: 'כל VLAN היא אזור Broadcast נפרד, ולכן רק VLAN 10 שומעת.' },
      },
      {
        title: 'למה זה טוב?',
        text: ['ביצועים: פחות Broadcast בכל רשת, אז הרשת מהירה יותר. אבטחה: מחשב אורחים לא רואה את מחשבי ההנהלה. ניהול: אפשר לקבץ לפי תפקיד ולא לפי מיקום, ולהזיז עובד בלי להזיז כבלים. חיסכון: מתג אחד משרת כמה רשתות.'],
        bullets: ['ביצועים, אבטחה, ניהול נוח, חיסכון בציוד', 'קבוצה לפי תפקיד ולא לפי מקום פיזי'],
        widget: 'none',
        check: { q: 'איזה יתרון של VLAN הוא "אורחים לא רואים את מחשבי ההנהלה"?', options: ['חיסכון בציוד', 'אבטחה', 'מהירות כבל'], correct: 1, explain: 'הפרדה בין קבוצות היא יתרון אבטחה.' },
      },
      {
        title: 'מספרים וסוגים',
        text: ['לכל VLAN יש מספר. VLAN 1 היא ברירת המחדל: בהתחלה כל הפורטים בה, ואי אפשר למחוק אותה. הטווח הרגיל הוא 1 עד 1005 (המספרים 1002 עד 1005 שמורים), והטווח המורחב הוא 1006 עד 4094.', 'סוגים: Default (VLAN 1), Data (משתמשים), Management (ניהול המכשירים), Native (עובר בלי תג, שיעור 31) ו-Voice (טלפוניה).'],
        bullets: ['VLAN 1 = ברירת מחדל, אי אפשר למחוק', 'טווח רגיל 1-1005, מורחב 1006-4094', 'סוגים: Default, Data, Management, Native, Voice'],
        widget: 'none',
        check: { q: 'איזה מספר הוא VLAN ברירת המחדל?', options: ['0', '1', '10', '4094'], correct: 1, explain: 'VLAN 1 היא ברירת המחדל, וכל הפורטים בה מההתחלה.' },
      },
      {
        title: 'יוצרים VLAN ומשייכים פורטים',
        text: ['קודם יוצרים את ה-VLAN ונותנים לה שם. אחר כך נכנסים לכל פורט, קובעים שהוא פורט גישה (Access) ומשייכים אותו. לקבוצת פורטים משתמשים ב-interface range.', 'לחצו על הפקודות לפי הסדר וראו את המסך.'],
        bullets: ['vlan 10 ואז name', 'switchport mode access ואז switchport access vlan 10', 'ההקצאה היא לכל פורט בנפרד'],
        widget: 'cli30a',
        check: { q: 'מה הפקודה ששייכת פורט ל-VLAN 10?', options: ['switchport access vlan 10', 'vlan 10 port', 'switchport mode vlan 10'], correct: 0, explain: 'switchport access vlan 10, אחרי switchport mode access.' },
      },
      {
        title: 'בודקים, משנים ומוחקים',
        text: ['show vlan brief מראה כל VLAN ואילו פורטים בה. כדי להעביר פורט, פשוט משייכים אותו שוב ל-VLAN אחרת. מחיקת VLAN (no vlan 10) לא מחזירה את הפורטים ל-VLAN 1: הם נשארים בלי VLAN ולא עובדים עד שמשייכים אותם מחדש.', 'תקשורת בין שני מחשבים באותה VLAN עוברת במתג. בין VLANים שונות צריך נתב (שיעור 32).'],
        bullets: ['show vlan brief = מי בכל VLAN', 'מחיקת VLAN משאירה את הפורטים בלי VLAN פעילה', 'בין VLANים שונות צריך נתב'],
        widget: 'cli30b',
        check: { q: 'איזו פקודה מציגה את ה-VLANים והפורטים בכל אחת?', options: ['show vlan brief', 'show ip route', 'show running-config only'], correct: 0, explain: 'show vlan brief מציגה כל VLAN, שמה והפורטים שלה.' },
      },
    ],
    quiz: [
      { q: 'מה ההגדרה הטובה ביותר של VLAN?', options: ['כבל מהיר במיוחד', 'חלוקה לוגית של המתג לכמה רשתות נפרדות', 'סוג של נתב'], correct: 1, explain: 'VLAN מחלקת מתג אחד לכמה רשתות לוגיות.' },
      { q: 'כמה אזורי Broadcast יש במתג עם 3 VLANים פעילות?', options: ['1', '3', '24'], correct: 1, explain: 'כל VLAN היא אזור Broadcast נפרד.' },
      { q: 'מה המספר הגבוה ביותר של VLAN?', options: ['1005', '4094', '4096'], correct: 1, explain: 'הטווח המורחב מגיע עד 4094.' },
      { q: 'מה נכון לגבי VLAN 1?', options: ['אפשר למחוק אותה', 'היא ברירת המחדל של כל הפורטים', 'היא שמורה לטלפוניה בלבד'], correct: 1, explain: 'VLAN 1 היא ברירת המחדל ואי אפשר למחוק אותה.' },
      { q: 'איזה סדר פקודות נכון בפורט?', options: ['switchport access vlan 10 ואז switchport mode access', 'switchport mode access ואז switchport access vlan 10', 'vlan 10 ואז show vlan'], correct: 1, explain: 'קודם קובעים פורט גישה, ואז משייכים ל-VLAN.' },
      { q: 'מחשבים באותה VLAN צריכים נתב כדי לדבר ביניהם?', options: ['כן, תמיד', 'לא, המתג מעביר ביניהם', 'רק בשעות עומס'], correct: 1, explain: 'באותה VLAN המתג מעביר. נתב נדרש בין VLANים.' },
      { q: 'מה קורה לפורטים של VLAN שנמחקה?', options: ['הם חוזרים אוטומטית ל-VLAN 1', 'הם נשארים בלי VLAN פעילה עד שמשייכים אותם', 'הם מכבים את המתג'], correct: 1, explain: 'הפורטים נשארים לא פעילים עד שמשייכים אותם מחדש.' },
      { q: 'איזה יתרון אינו של VLAN?', options: ['פחות Broadcast בכל רשת', 'חיבור מהיר יותר מכבל סיב', 'הפרדה בין קבוצות'], correct: 1, explain: 'VLAN לא משפרת את מהירות הכבל.' },
      { q: 'איזו פקודה נכנסת לכמה פורטים בבת אחת?', options: ['interface vlan 2', 'interface range fa0/2 - 3', 'show vlan brief'], correct: 1, explain: 'interface range מגדיר קבוצת פורטים יחד.' },
      { q: 'לאיזה סוג VLAN שייכים טלפוני הרשת?', options: ['Native', 'Default', 'Voice'], correct: 2, explain: 'Voice VLAN מיועד לטלפוניה.' },
      { q: 'איזה מספר אפשר לתת ל-VLAN חדש?', options: ['1', '1002', '40'], correct: 2, explain: 'VLAN 1 כבר קיים, ו-1002 שמור.' },
      { q: 'למה VLAN משפר ביצועים?', options: ['כי הכבל ארוך יותר', 'כי אזורי ה-Broadcast קטנים יותר', 'כי אין יותר מתג'], correct: 1, explain: 'פחות מחשבים מקבלים כל Broadcast.' },
    ],
  },
};
export const LESSON_ORDER = ['l30','l31','l32','l33','l34','l35'];
