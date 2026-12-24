/** The end of the story: a short picture sequence, then the credits roll. Any key or tap moves on. */
import { titleArt } from './scenery';
import { sfx, setMood } from '../sfx';

const SCENES: { art: string[]; cls: string; text: string }[] = [
  { art: ['courier10'], cls: 'one', text: 'האור עלה מהמשואה, עבר קומה אחרי קומה, ובכל חדר נדלק הצבע שלו.' },
  { art: ['b-flood4', 'b-keeper0', 'b-rail1', 'b-compass0', 'b-forge0', 'b-storm0'], cls: 'row', text: 'השומרים לא היו רעים. הם רק שמעו את כולם בבת אחת. עכשיו כל אחד שומע את הרשת שלו.' },
  { art: ['keshet'], cls: 'one', text: 'קשת פקחה עיניים. ״חלמתי שמישהו קטן הולך בחושך ומחזיק את הפנס שלי. ידעתי שתגיע.״' },
  { art: ['courier10', 'keshet'], cls: 'two', text: 'השטף נגמר. בעיר למטה, חלון אחר חלון, אנשים שלחו הודעה ראשונה וקיבלו תשובה.' },
];
export function playFinale(done: () => void) {
  const root = document.getElementById('screen')!;
  root.classList.remove('hide');
  root.replaceChildren(titleArt(false));
  setMood('afterglow');
  const stage = document.createElement('div');
  stage.className = 'finale';
  const pic = document.createElement('div'),
    text = document.createElement('p'),
    next = document.createElement('button'),
    skip = document.createElement('button');
  pic.className = 'pic';
  next.className = 'mbtn big';
  skip.className = 'mbtn skip';
  next.type = skip.type = 'button';
  next.textContent = 'המשך';
  skip.textContent = 'דילוג לסוף';
  stage.append(pic, text, next, skip);
  root.append(stage);
  let i = -1;
  const end = () => {
    window.removeEventListener('keydown', onKey, true);
    root.replaceChildren();
    done();
  };
  const step = () => {
    i++;
    const s = SCENES[i];
    if (!s) {
      if (i > SCENES.length) return end();
      stage.classList.add('final');
      pic.className = 'pic';
      pic.textContent = 'סוף';
      text.textContent = 'תודה ששמרתם על המגדל.';
      sfx.win();
      return;
    }
    pic.className = 'pic ' + s.cls;
    pic.replaceChildren(
      ...s.art.map((n) => {
        const img = document.createElement('img');
        img.src = import.meta.env.BASE_URL + 'sprites/' + n + '.png';
        img.alt = '';
        return img;
      }),
    );
    text.textContent = s.text;
    // Restarts the entrance animation.
    stage.classList.remove('in');
    void stage.offsetWidth;
    stage.classList.add('in');
    sfx.card();
  };
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.repeat) return;
    if (e.key === 'Escape') end();
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      step();
    }
  };
  window.addEventListener('keydown', onKey, true);
  next.onclick = step;
  skip.onclick = end;
  step();
}
