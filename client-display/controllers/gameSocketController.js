/**
 * Contrôleur display : branche les événements Socket.io sur la vue jeu (Phaser).
 * Séparation MVC : la scène reste une vue ; la logique d’écoute réseau vit ici.
 */
import * as Hud from '../views/game/hud.js';
import * as Effects from '../views/game/effects.js';
import * as HeroEffects from '../views/game/heroEffects.js';
import * as MapLayer from '../views/game/mapLayer.js';
import { onStateUpdate } from '../views/game/stateUpdate.js';
import { applyDisplayStateDelta } from '../utils/mergeDisplayStateDelta.js';

/** Événements réservés à la GameScene : retirés avant ré-enregistrement (socket singleton → évite doublons). */
const GAME_SCENE_SOCKET_EVENTS = [
  'map_data',
  'state_update',
  'sound_event',
  'damage_indicator',
  'kill_feed',
  'player_comment',
  'match_end',
  'overtime_start',
  'back_to_lobby',
  'powerup_spawn',
  'powerup_despawn',
  'hero_freeze',
  'hero_zone',
  'hero_violet',
  'hero_dash',
  'hero_warudo_local',
  'hero_dio_knives',
  'hero_clones_spawn',
  'hero_rasengan',
  'hero_flames',
  'hero_tsukuyomi',
  'hero_laser',
  'hero_teleport',
  'hero_godspeed',
  'hero_palm',
  'hero_emp',
  'hero_gear5',
  'hero_dismantle',
  'hero_toji_burst',
  'hero_toji_weapon',
  'hero_roadroller',
  'hero_ability_display',
  'hero_megumi_dog',
  'hero_mahito_touch',
  'hero_jogo_meteor',
  'hero_hakari_jackpot',
  'hero_higuruma_exec',
  'hero_yuta_rika',
  'hero_tanjiro_sun',
  'hero_tanjiro_water',
  'hero_zoro_dash',
  'hero_zoro_oni',
  'hero_ichigo_getsuga',
  'hero_ichigo_bankai'
];

export function registerGameSceneSockets(scene) {
  const s = scene.socket;
  for (const ev of GAME_SCENE_SOCKET_EVENTS) s.off(ev);
  s.on('map_data', (data) => {
    if (!data?.mapId || !data.walls?.length) {
      console.error('[GameScene] map_data rejeté : mapId et walls requis', data);
      return;
    }
    scene.registry.set('mapData', data);
    const add = (obj) => {
      scene.rootScale.add(obj);
      return obj;
    };
    MapLayer.redrawAllMapVisuals(scene, add);
  });
  s.on('state_update', (payload) => {
    const prev = scene.registry.get('lastDisplayGameState') || null;
    const merged = applyDisplayStateDelta(prev, payload);
    if (!merged) return;
    scene.registry.set('lastDisplayGameState', merged);
    onStateUpdate(scene, merged);
  });
  s.on('sound_event', (payload) => Effects.onSoundEvent(scene, payload));
  s.on('damage_indicator', (data) => Effects.onDamageIndicator(scene, data));
  s.on('kill_feed', ({ killer, victim, weapon }) => Hud.onKillFeed(scene, killer, victim, weapon));
  s.on('player_comment', ({ name, text }) => Hud.onPlayerComment(scene, name, text));
  s.on('match_end', (data) => Hud.onMatchEnd(scene, data));
  s.on('overtime_start', () => Hud.onOvertimeStart(scene));
  s.on('back_to_lobby', (payload) => {
    scene.registry.set('lobbyReturnReason', payload?.reason ?? null);
    scene.scene.start('LobbyScene');
  });
  s.on('powerup_spawn', (data) => Effects.spawnPowerUp(scene, data));
  s.on('powerup_despawn', (data) => Effects.despawnPowerUp(scene, data));

  s.on('hero_freeze', (data) => HeroEffects.onHeroFreeze(scene, data));
  s.on('hero_zone', (data) => HeroEffects.onHeroZone(scene, data));
  s.on('hero_violet', (data) => HeroEffects.onHeroViolet(scene, data));
  s.on('hero_dash', (data) => HeroEffects.onHeroDash(scene, data));
  s.on('hero_warudo_local', (data) => HeroEffects.onHeroWarudoLocal(scene, data));
  s.on('hero_dio_knives', (data) => HeroEffects.onHeroDioKnives(scene, data));
  s.on('hero_clones_spawn', (data) => HeroEffects.onHeroClonesSpawn(scene, data));
  s.on('hero_rasengan', (data) => HeroEffects.onHeroRasengan(scene, data));
  s.on('hero_flames', (data) => HeroEffects.onHeroFlames(scene, data));
  s.on('hero_tsukuyomi', (data) => HeroEffects.onHeroTsukuyomi(scene, data));
  s.on('hero_laser', (data) => HeroEffects.onHeroLaser(scene, data));
  s.on('hero_teleport', (data) => HeroEffects.onHeroTeleport(scene, data));
  s.on('hero_godspeed', (data) => HeroEffects.onHeroGodspeed(scene, data));
  s.on('hero_palm', (data) => HeroEffects.onHeroPalm(scene, data));
  s.on('hero_emp', (data) => HeroEffects.onHeroEmp(scene, data));
  s.on('hero_gear5', (data) => HeroEffects.onHeroGear5(scene, data));
  s.on('hero_dismantle', (data) => HeroEffects.onHeroDismantle(scene, data));
  s.on('hero_toji_burst', (data) => HeroEffects.onHeroTojiBurst(scene, data));
  s.on('hero_toji_weapon', (data) => HeroEffects.onHeroTojiWeapon(scene, data));
  s.on('hero_roadroller', (data) => HeroEffects.onHeroRoadroller(scene, data));
  s.on('hero_ability_display', (data) => HeroEffects.onHeroAbilityDisplay(scene, data));
  s.on('hero_megumi_dog', (data) => HeroEffects.onHeroMegumiDog(scene, data));
  s.on('hero_mahito_touch', (data) => HeroEffects.onHeroMahitoTouch(scene, data));
  s.on('hero_jogo_meteor', (data) => HeroEffects.onHeroJogoMeteor(scene, data));
  s.on('hero_hakari_jackpot', (data) => HeroEffects.onHeroHakariJackpot(scene, data));
  s.on('hero_higuruma_exec', (data) => HeroEffects.onHeroHigurumaExec(scene, data));
  s.on('hero_yuta_rika', (data) => HeroEffects.onHeroYutaRika(scene, data));
  s.on('hero_tanjiro_sun', (data) => HeroEffects.onHeroTanjiroSun(scene, data));
  s.on('hero_tanjiro_water', (data) => HeroEffects.onHeroTanjiroWater(scene, data));
  s.on('hero_zoro_dash', (data) => HeroEffects.onHeroZoroDash(scene, data));
  s.on('hero_zoro_oni', (data) => HeroEffects.onHeroZoroOni(scene, data));
  s.on('hero_ichigo_getsuga', (data) => HeroEffects.onHeroIchigoGetsuga(scene, data));
  s.on('hero_ichigo_bankai', (data) => HeroEffects.onHeroIchigoBankai(scene, data));
}
