// Zabieranie serc potworom. Uzywa tego cios bohatera i wiezyczka.
import { emit } from '../events.js';
import { playGroan } from '../audio.js';
import { pushOutOfObstacles } from '../ground.js';

// Pokazuje nad glowa potwora tyle serc, ile mu zostalo
export function showMonsterHearts(monster) {
  const data = monster.userData;
  data.hpBlocks.forEach((block, i) => { block.visible = i < data.hp; });
  if (data.hpBar) data.hpBar.scale.x = Math.max(0.001, data.hp / data.maxHp); // pasek bossa robi sie krotszy
}

// Zabiera potworowi serca i odpycha go od miejsca (fromX, fromZ)
export function damageMonster(monster, damage, fromX, fromZ, knockback) {
  const data = monster.userData;
  data.hp = Math.max(0, data.hp - damage);
  playGroan(data.type.kind === 'big'); // uderzony potwor jeczy
  showMonsterHearts(monster);
  data.awake = true; // uderzony potwor z obozu budzi sie
  data.hitTimer = 0.15;
  if (data.hp === 0) {
    data.dying = true; // potwor znika
    emit('monsterDefeated', monster); // nagrody rozdaje rewards.js
    return;
  }
  // Potwor odlatuje do tylu
  const awayX = monster.position.x - fromX;
  const awayZ = monster.position.z - fromZ;
  const awayDist = Math.hypot(awayX, awayZ);
  if (awayDist > 0.001 && knockback > 0) {
    monster.position.x += (awayX / awayDist) * knockback;
    monster.position.z += (awayZ / awayDist) * knockback;
    if (!data.flying) pushOutOfObstacles(monster.position, 0.5);
  }
}
