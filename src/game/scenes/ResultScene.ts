import Phaser from 'phaser';
import { getRanking } from '../../sim/match';
import type { Difficulty, MatchState } from '../../sim/types';
import { DIFFICULTY_LABEL } from '../labels';
import { COLORS, UI } from '../palette';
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
    this.cameras.main.setBackgroundColor(COLORS.bg);
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(COLORS.bg, 1);
    g.fillRect(0, 0, 1600, 900);
    g.fillStyle(COLORS.player, 0.045);
    g.fillCircle(200, 120, 320);
    g.fillStyle(COLORS.bot, 0.045);
    g.fillCircle(1420, 800, 320);
    g.lineStyle(1, COLORS.grid, 0.6);
    for (let x = 80; x < 1600; x += 80) g.lineBetween(x, 0, x, 900);
    for (let y = 80; y < 900; y += 80) g.lineBetween(0, y, 1600, y);
    g.lineStyle(4, COLORS.arenaBorder, 1);
    g.strokeRect(2, 2, 1596, 896);

    const title = this.add
      .text(800, 108, '对局结束', {
        fontFamily: UI.font,
        fontSize: '84px',
        fontStyle: 'bold',
        color: '#f4f9fd',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    title.setStroke('#0b4a5e', 10);
    title.setShadow(0, 8, '#03060a', 0, true, true);

    this.add
      .text(800, 186, `${DIFFICULTY_LABEL[data.difficulty]} 难度`, {
        fontFamily: UI.font,
        fontSize: '30px',
        color: UI.textDim,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);

    const ranking = getRanking(data.state);
    const player = data.state.archers.find((a) => !a.isBot);
    const playerId = player?.id ?? -1;
    const rank = player ? ranking.findIndex((a) => a.id === player.id) + 1 : 0;

    // --- Ranking table -------------------------------------------------------
    const table = this.add.graphics().setDepth(4);
    table.fillStyle(UI.panel, 0.72);
    table.fillRoundedRect(TABLE_X, TABLE_Y, TABLE_W, TABLE_H, 24);
    table.lineStyle(2.5, 0x2c3a4f, 1);
    table.strokeRoundedRect(TABLE_X, TABLE_Y, TABLE_W, TABLE_H, 24);

    const header = (text: string, x: number, originX: number): void => {
      this.add
        .text(x, TABLE_Y + 36, text, {
          fontFamily: UI.font,
          fontSize: '26px',
          color: UI.textFaint,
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
        table.fillStyle(COLORS.player, 0.16);
        table.fillRoundedRect(TABLE_X + 16, rowY, TABLE_W - 32, ROW_H, 12);
        table.lineStyle(2, COLORS.player, 0.7);
        table.strokeRoundedRect(TABLE_X + 16, rowY, TABLE_W - 32, ROW_H, 12);
      }

      const rankColor = i === 0 ? UI.textGold : i === 1 ? UI.silver : i === 2 ? UI.bronze : UI.text;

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
          color: isPlayer ? UI.textAccent : UI.text,
        })
        .setOrigin(0, 0.5)
        .setDepth(5);

      this.add
        .text(COL_KILLS_R, cy, `${a.kills}`, {
          fontFamily: UI.font,
          fontSize: '30px',
          fontStyle: 'bold',
          color: UI.text,
        })
        .setOrigin(1, 0.5)
        .setDepth(5);

      this.add
        .text(COL_LEVEL_R, cy, `Lv.${a.level}`, {
          fontFamily: UI.font,
          fontSize: '28px',
          color: UI.textDim,
        })
        .setOrigin(1, 0.5)
        .setDepth(5);
    });

    // --- Summary panel -------------------------------------------------------
    table.fillStyle(UI.panel, 0.72);
    table.fillRoundedRect(SIDE_X, TABLE_Y, SIDE_W, TABLE_H, 24);
    table.lineStyle(2.5, 0x2c3a4f, 1);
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

    sideText('你的名次', 282, 28, UI.textDim);
    sideText(
      `第 ${rank} 名`,
      352,
      66,
      rank === 1 ? UI.textGold : rank === 2 ? UI.silver : rank === 3 ? UI.bronze : UI.text,
      true,
    );
    sideText(`得分 ${data.score}`, 430, 40, UI.text, true);
    sideText(
      data.isNewRecord ? `新纪录！最高分 ${data.best}` : `最高分 ${data.best}`,
      486,
      30,
      data.isNewRecord ? UI.textGold : UI.textDim,
      data.isNewRecord,
    );

    const group = new ButtonGroup(this);
    const btnW = 340;
    const btnH = 112;
    const btnX = SIDE_C - btnW / 2;
    const label = (text: string): ButtonLine[] => [
      { text, fontSize: 38, color: UI.text, bold: true },
    ];
    const again = new Button(this, {
      x: btnX,
      y: 560,
      w: btnW,
      h: btnH,
      radius: 24,
      variant: 'primary',
      depth: 6,
      lines: label('再来一局'),
      onClick: () => this.scene.start('Game', { difficulty: data.difficulty }),
    });
    const toTitle = new Button(this, {
      x: btnX,
      y: 692,
      w: btnW,
      h: btnH,
      radius: 24,
      variant: 'normal',
      depth: 6,
      lines: label('返回标题'),
      onClick: () => this.scene.start('Menu'),
    });
    group.addLayer([again, toTitle]);
  }
}
