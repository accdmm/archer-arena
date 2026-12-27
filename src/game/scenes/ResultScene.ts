import Phaser from 'phaser';
import { getRanking } from '../../sim/match';
import { clearSave } from '../storage';
import type { Difficulty, MatchState } from '../../sim/types';
import { DIFFICULTY_LABEL } from '../labels';
import { COLORS, UI } from '../palette';
import { BLOCK_STYLES, drawBlock } from '../render/blocks';
import { Button, type ButtonLine } from '../ui/Button';
import { ButtonGroup } from '../ui/ButtonGroup';

export interface ResultSceneData {
  difficulty: Difficulty;
  state: MatchState;
  score: number;
  best: number;
  isNewRecord: boolean;
}

const TABLE_X = 140;
const TABLE_W = 940;
const TABLE_Y = 236;
const TABLE_H = 584;
const ROW_Y0 = 306;
const ROW_H = 52;
const ROW_STEP = 58;
const COL_RANK_C = 210;
const COL_NAME_X = 286;
const COL_KILLS_R = 840;
const COL_LEVEL_R = 990;

const SIDE_X = 1104;
const SIDE_W = 380;
const SIDE_C = SIDE_X + SIDE_W / 2;

export class ResultScene extends Phaser.Scene {
  private result: ResultSceneData | null = null;

  constructor() {
    super('Result');
  }

  init(data: Partial<ResultSceneData>): void {
    this.result = data.state ? (data as ResultSceneData) : null;
  }

  create(): void {
    const data = this.result;
    if (!data) {
      this.scene.start('Menu');
      return;
    }
    this.cameras.main.setBackgroundColor('#c2a06c');
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(COLORS.ground, 1);
    g.fillRect(0, 0, 1600, 900);
    g.lineStyle(2, COLORS.groundGrid, 0.06);
    for (let x = 80; x < 1600; x += 80) g.lineBetween(x, 0, x, 900);
    for (let y = 80; y < 900; y += 80) g.lineBetween(0, y, 1600, y);
    g.lineStyle(14, COLORS.arenaBorder, 1);
    g.strokeRect(7, 7, 1586, 886);
    g.lineStyle(3, 0xffffff, 0.12);
    g.strokeRect(16, 16, 1568, 868);
    drawBlock(g, 30, 34, 96, 96, BLOCK_STYLES[0]);
    drawBlock(g, 1480, 34, 88, 88, BLOCK_STYLES[2]);
    drawBlock(g, 40, 796, 220, 56, BLOCK_STYLES[1]);
    drawBlock(g, 1424, 770, 140, 82, BLOCK_STYLES[1]);

    const title = this.add
      .text(800, 108, '对局结束', {
        fontFamily: UI.font,
        fontSize: '84px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    title.setStroke(UI.textStroke, 14);
    title.setShadow(0, 8, 'rgba(42,28,12,0.45)', 0, true, true);

    this.add
      .text(800, 186, `${DIFFICULTY_LABEL[data.difficulty]} 难度`, {
        fontFamily: UI.font,
        fontSize: '30px',
        fontStyle: 'bold',
        color: UI.inkNote,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);

    const ranking = getRanking(data.state);
    const player = data.state.archers.find((a) => !a.isBot);
    const playerId = player?.id ?? -1;
    const rank = player ? ranking.findIndex((a) => a.id === player.id) + 1 : 0;

    // --- Ranking table -------------------------------------------------------
    const table = this.add.graphics().setDepth(4);
    table.fillStyle(0xffffff, 0.94);
    table.fillRoundedRect(TABLE_X, TABLE_Y, TABLE_W, TABLE_H, 24);
    table.lineStyle(3, 0xc4cfdb, 1);
    table.strokeRoundedRect(TABLE_X, TABLE_Y, TABLE_W, TABLE_H, 24);

    const header = (text: string, x: number, originX: number): void => {
      this.add
        .text(x, TABLE_Y + 36, text, {
          fontFamily: UI.font,
          fontSize: '26px',
          color: UI.inkFaint,
        })
        .setOrigin(originX, 0.5)
        .setDepth(5);
    };
    header('名次', COL_RANK_C, 0.5);
    header('玩家', COL_NAME_X, 0);
    header('击杀', COL_KILLS_R, 1);
    header('等级', COL_LEVEL_R, 1);

    ranking.forEach((a, i) => {
      const rowY = ROW_Y0 + i * ROW_STEP;
      const cy = rowY + ROW_H / 2;
      const isPlayer = a.id === playerId;

      if (isPlayer) {
        table.fillStyle(UI.accent, 0.16);
        table.fillRoundedRect(TABLE_X + 16, rowY, TABLE_W - 32, ROW_H, 12);
        table.lineStyle(3, UI.accent, 0.85);
        table.strokeRoundedRect(TABLE_X + 16, rowY, TABLE_W - 32, ROW_H, 12);
      }

      const rankColor = i === 0 ? UI.inkGold : i === 1 ? UI.silver : i === 2 ? UI.bronze : UI.ink;

      this.add
        .text(COL_RANK_C, cy, `${i + 1}`, {
          fontFamily: UI.font,
          fontSize: '32px',
          fontStyle: 'bold',
          color: rankColor,
        })
        .setOrigin(0.5, 0.5)
        .setDepth(5);

      this.add
        .text(COL_NAME_X, cy, a.name, {
          fontFamily: UI.font,
          fontSize: '30px',
          fontStyle: 'bold',
          color: isPlayer ? UI.inkAccent : UI.ink,
        })
        .setOrigin(0, 0.5)
        .setDepth(5);

      this.add
        .text(COL_KILLS_R, cy, `${a.kills}`, {
          fontFamily: UI.font,
          fontSize: '30px',
          fontStyle: 'bold',
          color: UI.ink,
        })
        .setOrigin(1, 0.5)
        .setDepth(5);

      this.add
        .text(COL_LEVEL_R, cy, `Lv.${a.level}`, {
          fontFamily: UI.font,
          fontSize: '28px',
          color: UI.inkDim,
        })
        .setOrigin(1, 0.5)
        .setDepth(5);
    });

    // --- Summary panel -------------------------------------------------------
    table.fillStyle(0xffffff, 0.94);
    table.fillRoundedRect(SIDE_X, TABLE_Y, SIDE_W, TABLE_H, 24);
    table.lineStyle(3, 0xc4cfdb, 1);
    table.strokeRoundedRect(SIDE_X, TABLE_Y, SIDE_W, TABLE_H, 24);

    const sideText = (
      text: string,
      y: number,
      fontSize: number,
      color: string,
      bold = false,
    ): Phaser.GameObjects.Text =>
      this.add
        .text(SIDE_C, y, text, {
          fontFamily: UI.font,
          fontSize: `${fontSize}px`,
          fontStyle: bold ? 'bold' : 'normal',
          color,
        })
        .setOrigin(0.5, 0.5)
        .setDepth(5);

    sideText('你的名次', 282, 28, UI.inkDim);
    sideText(
      `第 ${rank} 名`,
      352,
      66,
      rank === 1 ? UI.inkGold : rank === 2 ? UI.silver : rank === 3 ? UI.bronze : UI.ink,
      true,
    );
    sideText(`得分 ${data.score}`, 430, 40, UI.ink, true);
    sideText(
      data.isNewRecord ? `新纪录！最高分 ${data.best}` : `最高分 ${data.best}`,
      486,
      30,
      data.isNewRecord ? UI.inkGold : UI.inkDim,
      data.isNewRecord,
    );
    const totalSecs = Math.floor(data.state.time);
    const mm = String(Math.floor(totalSecs / 60)).padStart(2, '0');
    const ss = String(totalSecs % 60).padStart(2, '0');
    sideText(`用时 ${mm}:${ss} · 击杀 ${player?.kills ?? 0}`, 524, 24, UI.inkDim);

    const group = new ButtonGroup(this);
    const btnW = 340;
    const btnH = 112;
    const btnX = SIDE_C - btnW / 2;
    const label = (text: string, color: string): ButtonLine[] => [
      { text, fontSize: 38, color, bold: true },
    ];
    const again = new Button(this, {
      x: btnX,
      y: 560,
      w: btnW,
      h: btnH,
      radius: 24,
      variant: 'primary',
      depth: 6,
      lines: label('再来一局', UI.text),
      onClick: () => {
        clearSave();
        const name = data.state.archers.find((a) => !a.isBot)?.name;
        this.scene.start('Game', { difficulty: data.difficulty, playerName: name });
      },
    });
    const toTitle = new Button(this, {
      x: btnX,
      y: 692,
      w: btnW,
      h: btnH,
      radius: 24,
      variant: 'light',
      depth: 6,
      lines: label('返回标题', UI.ink),
      onClick: () => this.scene.start('Menu'),
    });
    group.addLayer([again, toTitle]);
  }
}
