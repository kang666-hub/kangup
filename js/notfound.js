// 404 頁：CONTINUE? 倒數 9→0，歸零回首頁；減少動態偏好時不倒數、只留按鈕
import { t } from './i18n.js';

const root = document.getElementById('gameover');
const num = document.getElementById('nf-count');
const hint = document.getElementById('nf-hint');
const START = 9;
let left = START;

const draw = () => {
  num.textContent = String(left);
  hint.textContent = t('nf.hint').replace('{n}', left);
};

if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  root.classList.add('static');
} else {
  draw();
  document.addEventListener('langchange', draw);
  const timer = setInterval(() => {
    left -= 1;
    draw();
    if (left <= 0) {
      clearInterval(timer);
      location.href = '/';
    }
  }, 1000);
}
