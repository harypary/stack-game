import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableWithoutFeedback, StyleSheet,
  Dimensions, Animated, StatusBar, TouchableOpacity,
  Platform, AppState, ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── 広告フラグ ──
const ADS_ENABLED = true;
let RewardedAd, RewardedAdEventType, TestIds;
if (ADS_ENABLED) {
  const m = require('react-native-google-mobile-ads');
  RewardedAd = m.RewardedAd;
  RewardedAdEventType = m.RewardedAdEventType;
  TestIds = m.TestIds;
}
// リワード広告ユニットID
const AD_STAMINA   = ADS_ENABLED ? 'ca-app-pub-8388601065600220/2987730455' : 'ca-app-pub-3940256099942544/1712485313';
const AD_COIN_BOOST = ADS_ENABLED ? 'ca-app-pub-8388601065600220/5573172404' : 'ca-app-pub-3940256099942544/1712485313';

const { width: SW, height: SH } = Dimensions.get('window');
const BLOCK_H   = 28;
const INIT_W    = SW * 0.56;
// ブロックを積む基準Y（画面下部）
const BASE_Y    = SH * 0.82;
// カメラが追い始めるスタック高さ（何段積んだら追従開始）
const CAM_START = 6;
// 1ブロック積むたびにカメラが移動するY量
const CAM_STEP  = BLOCK_H;
const PERFECT_THR = 7;
const FONT = Platform.OS === 'ios' ? 'Courier New' : 'monospace';
const MAX_STAMINA = 5;
const STAMINA_MS  = 5 * 60 * 1000;

// ─── スピード設定（中間レベル）───
// 序盤はしっかりとした速さ、後半は爆速
const getSpeed = (score) => {
  if (score === 0) return 140;
  return Math.min(140 + score * 5, 380);
};

const calcCoins = (score) => Math.max(1, score);

// ── ブロックカラー（全スキン共通・カラフル固定）──
const BLOCK_COLORS = [
  {main:'#00f5ff',dark:'#006677'},
  {main:'#ff00aa',dark:'#770044'},
  {main:'#aaff00',dark:'#447700'},
  {main:'#ff8800',dark:'#884400'},
  {main:'#cc00ff',dark:'#550088'},
  {main:'#00ffaa',dark:'#007744'},
  {main:'#ffcc00',dark:'#886600'},
];

// scene要素: strip|glow|circle|ring|rect|line|e
// ══════════════════════════════════════════════════
const SKINS = [
  // ─── 0: VOID ── 漆黒のスタート ───
  {
    id:0, name:'VOID', emoji:'⬛', unlockAt:0, desc:'漆黒のスタート',
    bg:'#000000', grid:'rgba(255,255,255,0.025)', accent:'#888888', floor:'rgba(255,255,255,0.15)',
    scene:[
      {type:'ring',cx:0.5,cy:0.5,r:200,thick:1,color:'rgba(255,255,255,0.04)'},
      {type:'ring',cx:0.5,cy:0.5,r:120,thick:1,color:'rgba(255,255,255,0.03)'},
      {type:'line',x:0.0,y:0.3,len:SW*1.4,rot:'30deg',thick:1,color:'rgba(255,255,255,0.025)'},
      {type:'line',x:0.0,y:0.6,len:SW*1.4,rot:'30deg',thick:1,color:'rgba(255,255,255,0.025)'},
      {type:'line',x:0.0,y:0.15,len:SW*1.4,rot:'-20deg',thick:1,color:'rgba(255,255,255,0.02)'},
      {type:'rect',cx:0.5,cy:0.5,w:120,h:120,color:'rgba(255,255,255,0.015)',rot:'45deg'},
      {type:'rect',cx:0.5,cy:0.5,w:200,h:200,color:'rgba(255,255,255,0.01)',rot:'45deg'},
    ],
  },

  // ─── 1: SPRING NIGHT ── 夜桜 ───
  {
    id:1, name:'SPRING', emoji:'🌸', unlockAt:50, desc:'夜桜の幻想',
    bg:'#060112', grid:'rgba(255,150,200,0.05)', accent:'#ff99cc', floor:'rgba(255,150,200,0.3)',
    scene:[
      {type:'strip',y:0,h:0.65,color:'#060112'},
      {type:'strip',y:0.65,h:0.1,color:'#0a0520'},
      {type:'strip',y:0.75,h:0.25,color:'#040010'},
      {type:'glow',cx:0.72,cy:0.14,r:100,color:'rgba(255,230,240,0.09)'},
      {type:'glow',cx:0.5,cy:0.35,r:240,color:'rgba(200,60,140,0.06)'},
      {type:'circle',cx:0.72,cy:0.13,r:32,color:'#fff5ee',glow:'rgba(255,220,230,0.2)',gr:80},
      // 月の輪
      {type:'ring',cx:0.72,cy:0.13,r:46,thick:1,color:'rgba(255,220,240,0.25)'},
      {type:'ring',cx:0.72,cy:0.13,r:62,thick:1,color:'rgba(255,200,230,0.12)'},
      // 斜めの桜吹雪ライン
      {type:'line',x:0.0,y:0.1,len:SW*1.6,rot:'15deg',thick:1,color:'rgba(255,150,200,0.07)'},
      {type:'line',x:0.0,y:0.3,len:SW*1.6,rot:'15deg',thick:1,color:'rgba(255,150,200,0.05)'},
      {type:'line',x:0.0,y:0.5,len:SW*1.6,rot:'15deg',thick:1,color:'rgba(255,150,200,0.05)'},
      // 菱形の花びら装飾
      {type:'rect',cx:0.15,cy:0.45,w:18,h:18,color:'rgba(255,150,200,0.18)',rot:'45deg'},
      {type:'rect',cx:0.85,cy:0.32,w:14,h:14,color:'rgba(255,180,220,0.15)',rot:'45deg'},
      {type:'e',c:'🌸',x:-0.1,y:0.25,s:120,o:0.45},
      {type:'e',c:'🌸',x:0.7,y:0.18,s:140,o:0.4},
      {type:'e',c:'🌸',x:0.05,y:0.1,s:28,o:0.85,rot:'15deg'},
      {type:'e',c:'🌸',x:0.22,y:0.06,s:20,o:0.7,rot:'-20deg'},
      {type:'e',c:'🌸',x:0.4,y:0.13,s:24,o:0.75,rot:'32deg'},
      {type:'e',c:'🌸',x:0.58,y:0.07,s:18,o:0.65,rot:'-12deg'},
      {type:'e',c:'🌸',x:0.82,y:0.22,s:22,o:0.7,rot:'20deg'},
      {type:'e',c:'🌸',x:0.14,y:0.3,s:16,o:0.55,rot:'-8deg'},
      {type:'e',c:'🌸',x:0.48,y:0.28,s:20,o:0.6,rot:'25deg'},
      {type:'e',c:'⭐',x:0.12,y:0.05,s:8,o:0.45},
      {type:'e',c:'⭐',x:0.35,y:0.08,s:7,o:0.4},
      {type:'e',c:'⭐',x:0.55,y:0.04,s:9,o:0.45},
    ],
  },

  // ─── 2: SUMMER BEACH ── 夏のビーチ ───
  {
    id:2, name:'SUMMER', emoji:'☀️', unlockAt:120, desc:'真夏のビーチ',
    bg:'#000e1e', grid:'rgba(0,200,255,0.06)', accent:'#ffdd44', floor:'rgba(255,220,60,0.35)',
    scene:[
      {type:'strip',y:0,h:0.22,color:'#001030'},
      {type:'strip',y:0.22,h:0.2,color:'#001840'},
      {type:'strip',y:0.42,h:0.18,color:'#002255'},
      {type:'strip',y:0.6,h:0.1,color:'#003366'},
      {type:'strip',y:0.7,h:0.1,color:'#002244'},
      {type:'strip',y:0.8,h:0.2,color:'#001530'},
      {type:'glow',cx:0.82,cy:0.12,r:200,color:'rgba(255,200,0,0.07)'},
      {type:'glow',cx:0.5,cy:0.65,r:260,color:'rgba(0,100,200,0.07)'},
      {type:'circle',cx:0.82,cy:0.11,r:50,color:'#ffee44',glow:'rgba(255,220,50,0.2)',gr:130},
      {type:'circle',cx:0.82,cy:0.11,r:32,color:'#ffff88'},
      // 太陽の光線（ライン放射状）
      {type:'line',x:0.82,y:0.11,len:160,rot:'0deg',thick:2,color:'rgba(255,220,50,0.15)'},
      {type:'line',x:0.82,y:0.11,len:160,rot:'45deg',thick:2,color:'rgba(255,220,50,0.15)'},
      {type:'line',x:0.82,y:0.11,len:160,rot:'90deg',thick:2,color:'rgba(255,220,50,0.15)'},
      {type:'line',x:0.82,y:0.11,len:160,rot:'135deg',thick:2,color:'rgba(255,220,50,0.15)'},
      // 水面の波紋リング
      {type:'ring',cx:0.5,cy:0.62,r:60,thick:1,color:'rgba(0,200,255,0.15)'},
      {type:'ring',cx:0.5,cy:0.62,r:100,thick:1,color:'rgba(0,200,255,0.1)'},
      {type:'ring',cx:0.5,cy:0.62,r:150,thick:1,color:'rgba(0,200,255,0.06)'},
      // 水平線
      {type:'line',x:0.0,y:0.42,len:SW,rot:'0deg',thick:1,color:'rgba(0,200,255,0.12)'},
      {type:'e',c:'🌴',x:-0.12,y:0.3,s:160,o:0.8},
      {type:'e',c:'🌴',x:0.72,y:0.24,s:140,o:0.75},
      {type:'e',c:'🌊',x:0.0,y:0.57,s:40,o:0.45},
      {type:'e',c:'🌊',x:0.32,y:0.58,s:36,o:0.4},
      {type:'e',c:'🌊',x:0.65,y:0.57,s:40,o:0.45},
      {type:'e',c:'🐚',x:0.12,y:0.72,s:32,o:0.75},
      {type:'e',c:'🦀',x:0.62,y:0.73,s:36,o:0.7},
      {type:'e',c:'🐠',x:0.4,y:0.62,s:26,o:0.6},
    ],
  },

  // ─── 3: AUTUMN ── 秋の夕暮れ ───
  {
    id:3, name:'AUTUMN', emoji:'🍁', unlockAt:220, desc:'秋の黄昏',
    bg:'#080200', grid:'rgba(255,100,20,0.05)', accent:'#ff8844', floor:'rgba(255,120,30,0.35)',
    scene:[
      {type:'strip',y:0,h:0.15,color:'#080200'},
      {type:'strip',y:0.15,h:0.2,color:'#120400'},
      {type:'strip',y:0.35,h:0.2,color:'#1c0600'},
      {type:'strip',y:0.55,h:0.15,color:'#140400'},
      {type:'strip',y:0.7,h:0.3,color:'#060100'},
      {type:'glow',cx:0.5,cy:0.56,r:300,color:'rgba(255,80,0,0.09)'},
      {type:'glow',cx:0.5,cy:0.56,r:160,color:'rgba(255,130,0,0.08)'},
      {type:'circle',cx:0.5,cy:0.58,r:46,color:'#ff6600',glow:'rgba(255,80,0,0.14)',gr:130},
      {type:'circle',cx:0.5,cy:0.58,r:28,color:'#ffaa00'},
      // 夕日リング
      {type:'ring',cx:0.5,cy:0.58,r:70,thick:1,color:'rgba(255,120,0,0.2)'},
      {type:'ring',cx:0.5,cy:0.58,r:110,thick:1,color:'rgba(255,100,0,0.12)'},
      {type:'ring',cx:0.5,cy:0.58,r:160,thick:2,color:'rgba(255,80,0,0.07)'},
      // 斜めに落ちる葉っぱライン
      {type:'line',x:0.0,y:0.2,len:SW*1.5,rot:'20deg',thick:1,color:'rgba(255,100,0,0.08)'},
      {type:'line',x:0.0,y:0.45,len:SW*1.5,rot:'-15deg',thick:1,color:'rgba(255,80,0,0.06)'},
      // 菱形の落ち葉
      {type:'rect',cx:0.25,cy:0.22,w:12,h:12,color:'rgba(255,100,0,0.25)',rot:'45deg'},
      {type:'rect',cx:0.7,cy:0.15,w:16,h:16,color:'rgba(255,140,0,0.2)',rot:'30deg'},
      {type:'rect',cx:0.45,cy:0.4,w:10,h:10,color:'rgba(255,80,0,0.2)',rot:'60deg'},
      {type:'e',c:'🌳',x:-0.06,y:0.3,s:145,o:0.65},
      {type:'e',c:'🌳',x:0.72,y:0.28,s:155,o:0.6},
      {type:'e',c:'🍁',x:0.08,y:0.12,s:30,o:0.85,rot:'18deg'},
      {type:'e',c:'🍂',x:0.28,y:0.08,s:24,o:0.75,rot:'-22deg'},
      {type:'e',c:'🍁',x:0.52,y:0.15,s:28,o:0.8,rot:'35deg'},
      {type:'e',c:'🍂',x:0.74,y:0.1,s:22,o:0.7,rot:'-10deg'},
      {type:'e',c:'🍁',x:0.42,y:0.3,s:20,o:0.6,rot:'28deg'},
      {type:'e',c:'🦔',x:0.55,y:0.71,s:48,o:0.75},
    ],
  },

  // ─── 4: WINTER ── 冬の夜 ───
  {
    id:4, name:'WINTER', emoji:'❄️', unlockAt:360, desc:'極夜の雪原',
    bg:'#00040c', grid:'rgba(150,200,255,0.05)', accent:'#88ccff', floor:'rgba(180,220,255,0.4)',
    scene:[
      {type:'strip',y:0,h:0.68,color:'#00030a'},
      {type:'strip',y:0.68,h:0.1,color:'#0a1520'},
      {type:'strip',y:0.78,h:0.22,color:'#0c1a28'},
      {type:'glow',cx:0.3,cy:0.22,r:200,color:'rgba(0,150,80,0.07)'},
      {type:'glow',cx:0.72,cy:0.26,r:180,color:'rgba(80,0,180,0.07)'},
      {type:'glow',cx:0.25,cy:0.13,r:130,color:'rgba(180,210,255,0.1)'},
      {type:'circle',cx:0.25,cy:0.12,r:30,color:'#eef5ff',glow:'rgba(180,210,255,0.18)',gr:75},
      // 月のリング
      {type:'ring',cx:0.25,cy:0.12,r:44,thick:1,color:'rgba(180,220,255,0.22)'},
      {type:'ring',cx:0.25,cy:0.12,r:60,thick:1,color:'rgba(180,220,255,0.1)'},
      // 雪の結晶（十字ライン）
      {type:'line',x:0.65,y:0.2,len:30,rot:'0deg',thick:2,color:'rgba(180,220,255,0.5)'},
      {type:'line',x:0.65,y:0.2,len:30,rot:'60deg',thick:2,color:'rgba(180,220,255,0.5)'},
      {type:'line',x:0.65,y:0.2,len:30,rot:'120deg',thick:2,color:'rgba(180,220,255,0.5)'},
      {type:'line',x:0.82,y:0.35,len:22,rot:'0deg',thick:1.5,color:'rgba(180,220,255,0.4)'},
      {type:'line',x:0.82,y:0.35,len:22,rot:'60deg',thick:1.5,color:'rgba(180,220,255,0.4)'},
      {type:'line',x:0.82,y:0.35,len:22,rot:'120deg',thick:1.5,color:'rgba(180,220,255,0.4)'},
      {type:'line',x:0.44,y:0.32,len:18,rot:'0deg',thick:1.5,color:'rgba(180,220,255,0.35)'},
      {type:'line',x:0.44,y:0.32,len:18,rot:'60deg',thick:1.5,color:'rgba(180,220,255,0.35)'},
      {type:'line',x:0.44,y:0.32,len:18,rot:'120deg',thick:1.5,color:'rgba(180,220,255,0.35)'},
      // 菱形の氷
      {type:'rect',cx:0.12,cy:0.55,w:14,h:14,color:'rgba(180,220,255,0.15)',rot:'45deg'},
      {type:'rect',cx:0.9,cy:0.48,w:12,h:12,color:'rgba(180,220,255,0.12)',rot:'45deg'},
      {type:'e',c:'🌲',x:-0.06,y:0.42,s:135,o:0.6},
      {type:'e',c:'🌲',x:0.76,y:0.38,s:145,o:0.55},
      {type:'e',c:'🐺',x:0.54,y:0.62,s:62,o:0.8},
      {type:'e',c:'🦌',x:0.1,y:0.64,s:54,o:0.7},
      {type:'e',c:'❄️',x:0.06,y:0.1,s:28,o:0.7},
      {type:'e',c:'❄️',x:0.46,y:0.13,s:26,o:0.65},
      {type:'e',c:'❄️',x:0.86,y:0.18,s:24,o:0.6},
      {type:'e',c:'⭐',x:0.1,y:0.04,s:9,o:0.55},
      {type:'e',c:'⭐',x:0.6,y:0.03,s:8,o:0.5},
      {type:'e',c:'⭐',x:0.92,y:0.04,s:9,o:0.45},
    ],
  },

  // ─── 5: JUNGLE ── 熱帯雨林 ───
  {
    id:5, name:'JUNGLE', emoji:'🌴', unlockAt:550, desc:'熱帯の密林',
    bg:'#010e02', grid:'rgba(0,200,80,0.06)', accent:'#00ff88', floor:'rgba(0,200,80,0.3)',
    scene:[
      {type:'strip',y:0,h:0.5,color:'#010e02'},
      {type:'strip',y:0.5,h:0.25,color:'#020a02'},
      {type:'strip',y:0.75,h:0.25,color:'#010602'},
      {type:'glow',cx:0.5,cy:0.0,r:220,color:'rgba(0,200,60,0.1)'},
      {type:'glow',cx:0.2,cy:0.42,r:170,color:'rgba(0,200,80,0.06)'},
      {type:'glow',cx:0.82,cy:0.35,r:150,color:'rgba(50,200,80,0.06)'},
      // 光の柱（ジャングルの木漏れ日）
      {type:'rect',cx:0.3,cy:0.25,w:8,h:240,color:'rgba(0,255,100,0.04)'},
      {type:'rect',cx:0.55,cy:0.3,w:6,h:200,color:'rgba(0,255,80,0.03)'},
      {type:'rect',cx:0.75,cy:0.22,w:10,h:260,color:'rgba(0,200,60,0.04)'},
      // 葉のシルエット菱形
      {type:'rect',cx:0.08,cy:0.38,w:20,h:20,color:'rgba(0,200,80,0.2)',rot:'30deg'},
      {type:'rect',cx:0.9,cy:0.45,w:18,h:18,color:'rgba(0,180,60,0.18)',rot:'-20deg'},
      {type:'rect',cx:0.5,cy:0.55,w:16,h:16,color:'rgba(0,200,70,0.15)',rot:'45deg'},
      // 斜め光線
      {type:'line',x:0.0,y:0.0,len:SW*1.8,rot:'40deg',thick:1,color:'rgba(0,255,80,0.04)'},
      {type:'line',x:0.0,y:0.25,len:SW*1.8,rot:'40deg',thick:1,color:'rgba(0,255,60,0.03)'},
      {type:'e',c:'🌴',x:-0.14,y:0.08,s:170,o:0.75},
      {type:'e',c:'🌴',x:0.64,y:0.04,s:160,o:0.7},
      {type:'e',c:'🌺',x:0.06,y:0.52,s:44,o:0.8},
      {type:'e',c:'🌺',x:0.7,y:0.55,s:40,o:0.75},
      {type:'e',c:'🦋',x:0.2,y:0.26,s:44,o:0.85,rot:'-10deg'},
      {type:'e',c:'🦜',x:0.74,y:0.2,s:50,o:0.8},
      {type:'e',c:'🐸',x:0.16,y:0.68,s:32,o:0.65},
    ],
  },

  // ─── 6: CORAL REEF ── サンゴ礁 ───
  {
    id:6, name:'CORAL', emoji:'🐠', unlockAt:800, desc:'熱帯の海の底',
    bg:'#000818', grid:'rgba(0,180,255,0.07)', accent:'#00ccff', floor:'rgba(0,180,255,0.35)',
    scene:[
      {type:'strip',y:0,h:0.25,color:'#001228'},
      {type:'strip',y:0.25,h:0.25,color:'#000e20'},
      {type:'strip',y:0.5,h:0.25,color:'#000818'},
      {type:'strip',y:0.75,h:0.25,color:'#000510'},
      {type:'glow',cx:0.65,cy:0.0,r:220,color:'rgba(0,180,255,0.1)'},
      {type:'glow',cx:0.2,cy:0.7,r:110,color:'rgba(0,180,255,0.1)'},
      {type:'glow',cx:0.72,cy:0.65,r:130,color:'rgba(0,220,200,0.09)'},
      // 水面からの光の波紋
      {type:'ring',cx:0.5,cy:0.0,r:120,thick:1,color:'rgba(0,200,255,0.1)'},
      {type:'ring',cx:0.5,cy:0.0,r:200,thick:1,color:'rgba(0,200,255,0.07)'},
      {type:'ring',cx:0.5,cy:0.0,r:290,thick:1,color:'rgba(0,200,255,0.04)'},
      // 泡の軌跡ライン
      {type:'line',x:0.18,y:0.0,len:SH*0.6,rot:'88deg',thick:1,color:'rgba(0,200,255,0.08)'},
      {type:'line',x:0.45,y:0.0,len:SH*0.55,rot:'92deg',thick:1,color:'rgba(0,220,200,0.07)'},
      {type:'line',x:0.72,y:0.0,len:SH*0.65,rot:'86deg',thick:1,color:'rgba(0,180,255,0.07)'},
      // 菱形の珊瑚
      {type:'rect',cx:0.5,cy:0.72,w:20,h:20,color:'rgba(255,80,120,0.2)',rot:'45deg'},
      {type:'rect',cx:0.22,cy:0.74,w:16,h:16,color:'rgba(255,120,60,0.18)',rot:'30deg'},
      {type:'e',c:'🪸',x:0.0,y:0.65,s:70,o:0.85},
      {type:'e',c:'🪸',x:0.7,y:0.67,s:65,o:0.8},
      {type:'e',c:'🐠',x:0.12,y:0.28,s:40,o:0.8},
      {type:'e',c:'🐡',x:0.7,y:0.2,s:42,o:0.75},
      {type:'e',c:'🐙',x:-0.02,y:0.46,s:58,o:0.65},
      {type:'e',c:'🪼',x:0.54,y:0.14,s:50,o:0.7},
      {type:'e',c:'🫧',x:0.24,y:0.52,s:24,o:0.5},
      {type:'e',c:'🫧',x:0.62,y:0.44,s:20,o:0.45},
    ],
  },

  // ─── 7: MOONLIGHT ── 月夜の森 ───
  {
    id:7, name:'MOONLIGHT', emoji:'🌙', unlockAt:1120, desc:'満月の夜の静寂',
    bg:'#010108', grid:'rgba(180,200,255,0.05)', accent:'#ddeeff', floor:'rgba(200,220,255,0.3)',
    scene:[
      {type:'strip',y:0,h:0.7,color:'#010108'},
      {type:'strip',y:0.7,h:0.08,color:'#050515'},
      {type:'strip',y:0.78,h:0.22,color:'#020210'},
      {type:'glow',cx:0.25,cy:0.13,r:130,color:'rgba(200,220,255,0.1)'},
      {type:'glow',cx:0.25,cy:0.75,r:180,color:'rgba(180,200,255,0.07)'},
      {type:'circle',cx:0.25,cy:0.12,r:46,color:'#eef5ff',glow:'rgba(200,220,255,0.2)',gr:100},
      // 月のリング多重
      {type:'ring',cx:0.25,cy:0.12,r:64,thick:1,color:'rgba(200,220,255,0.2)'},
      {type:'ring',cx:0.25,cy:0.12,r:84,thick:1,color:'rgba(200,220,255,0.1)'},
      {type:'ring',cx:0.25,cy:0.12,r:110,thick:1,color:'rgba(200,220,255,0.05)'},
      // 月光の斜めライン
      {type:'line',x:0.25,y:0.12,len:SH,rot:'75deg',thick:1,color:'rgba(200,220,255,0.06)'},
      {type:'line',x:0.25,y:0.12,len:SH,rot:'85deg',thick:1,color:'rgba(200,220,255,0.05)'},
      {type:'line',x:0.25,y:0.12,len:SH,rot:'95deg',thick:1,color:'rgba(200,220,255,0.05)'},
      // 菱形の星
      {type:'rect',cx:0.55,cy:0.08,w:8,h:8,color:'rgba(220,240,255,0.5)',rot:'45deg'},
      {type:'rect',cx:0.78,cy:0.14,w:6,h:6,color:'rgba(220,240,255,0.4)',rot:'45deg'},
      {type:'rect',cx:0.42,cy:0.06,w:7,h:7,color:'rgba(220,240,255,0.45)',rot:'45deg'},
      {type:'rect',cx:0.67,cy:0.04,w:5,h:5,color:'rgba(220,240,255,0.4)',rot:'45deg'},
      {type:'e',c:'🌲',x:-0.06,y:0.38,s:145,o:0.55},
      {type:'e',c:'🌲',x:0.74,y:0.34,s:155,o:0.5},
      {type:'e',c:'🦉',x:0.64,y:0.4,s:56,o:0.85},
      {type:'e',c:'🦇',x:0.28,y:0.3,s:34,o:0.7,rot:'-18deg'},
      {type:'e',c:'🦇',x:0.44,y:0.22,s:26,o:0.6,rot:'12deg'},
      {type:'e',c:'🦇',x:0.15,y:0.26,s:30,o:0.65,rot:'-6deg'},
      {type:'e',c:'⭐',x:0.06,y:0.04,s:10,o:0.6},
      {type:'e',c:'⭐',x:0.5,y:0.07,s:11,o:0.6},
      {type:'e',c:'⭐',x:0.88,y:0.04,s:9,o:0.5},
    ],
  },

  // ─── 8: SAKURA STORM ── 桜吹雪 ───
  {
    id:8, name:'SAKURA', emoji:'🌸', unlockAt:1520, desc:'嵐の桜吹雪',
    bg:'#050110', grid:'rgba(255,100,180,0.07)', accent:'#ff55bb', floor:'rgba(255,120,200,0.38)',
    scene:[
      {type:'strip',y:0,h:0.65,color:'#050110'},
      {type:'strip',y:0.65,h:0.2,color:'#080218'},
      {type:'strip',y:0.85,h:0.15,color:'#040010'},
      {type:'glow',cx:0.5,cy:0.4,r:320,color:'rgba(200,50,150,0.08)'},
      {type:'glow',cx:0.12,cy:0.58,r:200,color:'rgba(255,80,170,0.06)'},
      {type:'glow',cx:0.88,cy:0.55,r:180,color:'rgba(200,50,150,0.06)'},
      {type:'circle',cx:0.82,cy:0.1,r:32,color:'#fff0ff',glow:'rgba(255,200,255,0.2)',gr:80},
      // 月のリング
      {type:'ring',cx:0.82,cy:0.1,r:48,thick:1,color:'rgba(255,180,220,0.25)'},
      {type:'ring',cx:0.82,cy:0.1,r:65,thick:1,color:'rgba(255,150,200,0.12)'},
      // 花吹雪の嵐ライン（密集）
      {type:'line',x:0.0,y:0.05,len:SW*1.8,rot:'22deg',thick:1,color:'rgba(255,100,180,0.08)'},
      {type:'line',x:0.0,y:0.18,len:SW*1.8,rot:'22deg',thick:1,color:'rgba(255,80,160,0.07)'},
      {type:'line',x:0.0,y:0.32,len:SW*1.8,rot:'22deg',thick:1,color:'rgba(255,100,180,0.07)'},
      {type:'line',x:0.0,y:0.48,len:SW*1.8,rot:'22deg',thick:1,color:'rgba(255,80,160,0.05)'},
      {type:'line',x:0.0,y:0.12,len:SW*1.8,rot:'-12deg',thick:1,color:'rgba(255,120,190,0.05)'},
      // 花びらの菱形
      {type:'rect',cx:0.35,cy:0.25,w:14,h:14,color:'rgba(255,100,180,0.22)',rot:'30deg'},
      {type:'rect',cx:0.6,cy:0.35,w:12,h:12,color:'rgba(255,120,200,0.18)',rot:'-20deg'},
      {type:'rect',cx:0.18,cy:0.48,w:10,h:10,color:'rgba(255,80,160,0.2)',rot:'50deg'},
      {type:'e',c:'🌸',x:-0.18,y:0.22,s:170,o:0.45},
      {type:'e',c:'🌸',x:0.62,y:0.12,s:180,o:0.4},
      {type:'e',c:'🌸',x:0.04,y:0.07,s:32,o:0.9,rot:'22deg'},
      {type:'e',c:'🌸',x:0.2,y:0.04,s:24,o:0.8,rot:'-18deg'},
      {type:'e',c:'🌸',x:0.36,y:0.1,s:28,o:0.85,rot:'38deg'},
      {type:'e',c:'🌸',x:0.64,y:0.16,s:26,o:0.75,rot:'12deg'},
      {type:'e',c:'🌸',x:0.78,y:0.08,s:22,o:0.7,rot:'-32deg'},
      {type:'e',c:'🌸',x:0.44,y:0.3,s:22,o:0.65,rot:'-20deg'},
    ],
  },

  // ─── 9: ARCTIC ── 北極 ───
  {
    id:9, name:'ARCTIC', emoji:'🐧', unlockAt:2020, desc:'北極の仲間たち',
    bg:'#00050c', grid:'rgba(150,220,255,0.06)', accent:'#88eeff', floor:'rgba(180,240,255,0.45)',
    scene:[
      {type:'strip',y:0,h:0.62,color:'#00030a'},
      {type:'strip',y:0.62,h:0.1,color:'#0a1822'},
      {type:'strip',y:0.72,h:0.1,color:'#0d2030'},
      {type:'strip',y:0.82,h:0.18,color:'#0a1828'},
      {type:'glow',cx:0.2,cy:0.2,r:220,color:'rgba(0,180,100,0.09)'},
      {type:'glow',cx:0.65,cy:0.25,r:240,color:'rgba(80,0,200,0.08)'},
      {type:'glow',cx:0.9,cy:0.15,r:180,color:'rgba(0,150,80,0.08)'},
      {type:'circle',cx:0.88,cy:0.08,r:24,color:'#eef8ff',glow:'rgba(180,220,255,0.16)',gr:60},
      // 月のリング
      {type:'ring',cx:0.88,cy:0.08,r:38,thick:1,color:'rgba(180,230,255,0.2)'},
      {type:'ring',cx:0.88,cy:0.08,r:55,thick:1,color:'rgba(180,220,255,0.1)'},
      // 大きな雪の結晶ライン x3
      {type:'line',x:0.2,y:0.35,len:44,rot:'0deg',thick:2,color:'rgba(150,220,255,0.45)'},
      {type:'line',x:0.2,y:0.35,len:44,rot:'60deg',thick:2,color:'rgba(150,220,255,0.45)'},
      {type:'line',x:0.2,y:0.35,len:44,rot:'120deg',thick:2,color:'rgba(150,220,255,0.45)'},
      {type:'line',x:0.55,y:0.22,len:32,rot:'0deg',thick:1.5,color:'rgba(180,230,255,0.4)'},
      {type:'line',x:0.55,y:0.22,len:32,rot:'60deg',thick:1.5,color:'rgba(180,230,255,0.4)'},
      {type:'line',x:0.55,y:0.22,len:32,rot:'120deg',thick:1.5,color:'rgba(180,230,255,0.4)'},
      {type:'line',x:0.4,y:0.48,len:24,rot:'0deg',thick:1,color:'rgba(150,220,255,0.35)'},
      {type:'line',x:0.4,y:0.48,len:24,rot:'60deg',thick:1,color:'rgba(150,220,255,0.35)'},
      {type:'line',x:0.4,y:0.48,len:24,rot:'120deg',thick:1,color:'rgba(150,220,255,0.35)'},
      // 菱形の氷片
      {type:'rect',cx:0.72,cy:0.5,w:18,h:18,color:'rgba(180,230,255,0.2)',rot:'45deg'},
      {type:'rect',cx:0.1,cy:0.44,w:14,h:14,color:'rgba(150,210,255,0.18)',rot:'30deg'},
      {type:'e',c:'🌲',x:-0.06,y:0.4,s:130,o:0.55},
      {type:'e',c:'🌲',x:0.78,y:0.36,s:140,o:0.5},
      {type:'e',c:'🐧',x:0.04,y:0.6,s:64,o:0.9},
      {type:'e',c:'🐧',x:0.2,y:0.62,s:54,o:0.85},
      {type:'e',c:'🐧',x:0.35,y:0.63,s:46,o:0.8},
      {type:'e',c:'🐻‍❄️',x:0.6,y:0.58,s:76,o:0.85},
      {type:'e',c:'❄️',x:0.1,y:0.22,s:22,o:0.6},
      {type:'e',c:'⭐',x:0.32,y:0.06,s:7,o:0.5},
      {type:'e',c:'⭐',x:0.55,y:0.04,s:8,o:0.55},
    ],
  },

  // ─── 10: SAVANNA ── サバンナ ───
  {
    id:10, name:'SAVANNA', emoji:'🦒', unlockAt:2670, desc:'アフリカの大地',
    bg:'#0a0200', grid:'rgba(255,130,30,0.07)', accent:'#ff9944', floor:'rgba(255,140,40,0.4)',
    scene:[
      {type:'strip',y:0,h:0.1,color:'#0a0200'},
      {type:'strip',y:0.1,h:0.18,color:'#140400'},
      {type:'strip',y:0.28,h:0.16,color:'#1e0600'},
      {type:'strip',y:0.44,h:0.14,color:'#260800'},
      {type:'strip',y:0.58,h:0.12,color:'#1a0500'},
      {type:'strip',y:0.7,h:0.3,color:'#080100'},
      {type:'glow',cx:0.5,cy:0.57,r:320,color:'rgba(255,90,0,0.09)'},
      {type:'glow',cx:0.5,cy:0.57,r:180,color:'rgba(255,140,0,0.08)'},
      {type:'circle',cx:0.5,cy:0.58,r:48,color:'#ff6600',glow:'rgba(255,80,0,0.14)',gr:140},
      {type:'circle',cx:0.5,cy:0.58,r:30,color:'#ffaa00'},
      // 夕日のリング
      {type:'ring',cx:0.5,cy:0.58,r:74,thick:2,color:'rgba(255,120,0,0.2)'},
      {type:'ring',cx:0.5,cy:0.58,r:112,thick:1,color:'rgba(255,100,0,0.12)'},
      {type:'ring',cx:0.5,cy:0.58,r:165,thick:1,color:'rgba(255,80,0,0.07)'},
      // 光線（放射）
      {type:'line',x:0.5,y:0.58,len:280,rot:'30deg',thick:1,color:'rgba(255,140,0,0.06)'},
      {type:'line',x:0.5,y:0.58,len:280,rot:'-30deg',thick:1,color:'rgba(255,140,0,0.06)'},
      {type:'line',x:0.5,y:0.58,len:280,rot:'60deg',thick:1,color:'rgba(255,120,0,0.05)'},
      {type:'line',x:0.5,y:0.58,len:280,rot:'-60deg',thick:1,color:'rgba(255,120,0,0.05)'},
      // 水平線の地平線
      {type:'line',x:0.0,y:0.58,len:SW,rot:'0deg',thick:1,color:'rgba(255,100,0,0.15)'},
      {type:'e',c:'🌴',x:0.62,y:0.26,s:155,o:0.75},
      {type:'e',c:'🌴',x:-0.1,y:0.33,s:130,o:0.7},
      {type:'e',c:'🦒',x:0.66,y:0.3,s:100,o:0.85},
      {type:'e',c:'🦁',x:0.06,y:0.59,s:68,o:0.8},
      {type:'e',c:'🦓',x:0.32,y:0.61,s:56,o:0.75},
      {type:'e',c:'🐘',x:0.72,y:0.61,s:64,o:0.7},
      {type:'e',c:'🦅',x:0.3,y:0.18,s:40,o:0.7,rot:'10deg'},
    ],
  },

  // ─── 11: DEEP SEA ── 深海 ───
  {
    id:11, name:'DEEP SEA', emoji:'🦑', unlockAt:3520, desc:'深海の発光生物',
    bg:'#000008', grid:'rgba(0,200,180,0.07)', accent:'#00ffcc', floor:'rgba(0,220,200,0.4)',
    scene:[
      {type:'strip',y:0,h:0.35,color:'#000008'},
      {type:'strip',y:0.35,h:0.35,color:'#000006'},
      {type:'strip',y:0.7,h:0.3,color:'#000004'},
      {type:'glow',cx:0.15,cy:0.65,r:90,color:'rgba(0,220,180,0.13)'},
      {type:'glow',cx:0.75,cy:0.55,r:110,color:'rgba(0,200,255,0.12)'},
      {type:'glow',cx:0.4,cy:0.38,r:100,color:'rgba(100,0,255,0.1)'},
      {type:'glow',cx:0.88,cy:0.32,r:80,color:'rgba(0,255,150,0.11)'},
      // 発光リング（生物の周り）
      {type:'ring',cx:0.15,cy:0.65,r:50,thick:1,color:'rgba(0,220,180,0.2)'},
      {type:'ring',cx:0.75,cy:0.55,r:60,thick:1,color:'rgba(0,200,255,0.18)'},
      {type:'ring',cx:0.4,cy:0.38,r:55,thick:1,color:'rgba(100,0,255,0.16)'},
      {type:'ring',cx:0.88,cy:0.32,r:45,thick:1,color:'rgba(0,255,150,0.18)'},
      // 水流ライン（緩やかな曲線の代わりに）
      {type:'line',x:0.0,y:0.2,len:SW*1.2,rot:'5deg',thick:1,color:'rgba(0,200,200,0.07)'},
      {type:'line',x:0.0,y:0.4,len:SW*1.2,rot:'-3deg',thick:1,color:'rgba(0,180,200,0.06)'},
      {type:'line',x:0.0,y:0.6,len:SW*1.2,rot:'4deg',thick:1,color:'rgba(0,200,180,0.06)'},
      // 菱形の発光体
      {type:'rect',cx:0.3,cy:0.25,w:10,h:10,color:'rgba(0,255,200,0.3)',rot:'45deg'},
      {type:'rect',cx:0.68,cy:0.45,w:8,h:8,color:'rgba(0,200,255,0.28)',rot:'45deg'},
      {type:'rect',cx:0.5,cy:0.6,w:12,h:12,color:'rgba(100,0,255,0.22)',rot:'45deg'},
      {type:'rect',cx:0.85,cy:0.7,w:9,h:9,color:'rgba(0,255,150,0.25)',rot:'45deg'},
      {type:'e',c:'🦑',x:0.52,y:0.28,s:75,o:0.8},
      {type:'e',c:'🪼',x:0.06,y:0.14,s:65,o:0.75},
      {type:'e',c:'🪼',x:0.7,y:0.22,s:55,o:0.7},
      {type:'e',c:'🐙',x:-0.02,y:0.52,s:70,o:0.75},
      {type:'e',c:'✨',x:0.2,y:0.36,s:18,o:0.75},
      {type:'e',c:'✨',x:0.62,y:0.42,s:16,o:0.7},
      {type:'e',c:'✨',x:0.42,y:0.6,s:14,o:0.65},
    ],
  },

  // ─── 12: VOLCANO ── 火山 ───
  {
    id:12, name:'VOLCANO', emoji:'🌋', unlockAt:4620, desc:'火山の噴火',
    bg:'#040000', grid:'rgba(255,50,0,0.08)', accent:'#ff4400', floor:'rgba(255,60,0,0.45)',
    scene:[
      {type:'strip',y:0,h:0.55,color:'#030000'},
      {type:'strip',y:0.55,h:0.15,color:'#0c0100'},
      {type:'strip',y:0.7,h:0.3,color:'#070000'},
      {type:'glow',cx:0.5,cy:0.88,r:320,color:'rgba(255,60,0,0.13)'},
      {type:'glow',cx:0.2,cy:0.9,r:200,color:'rgba(255,40,0,0.1)'},
      {type:'glow',cx:0.82,cy:0.88,r:180,color:'rgba(255,80,0,0.1)'},
      // マグマの波紋リング（下から）
      {type:'ring',cx:0.5,cy:1.0,r:180,thick:2,color:'rgba(255,80,0,0.18)'},
      {type:'ring',cx:0.5,cy:1.0,r:260,thick:1,color:'rgba(255,60,0,0.12)'},
      {type:'ring',cx:0.5,cy:1.0,r:360,thick:1,color:'rgba(255,40,0,0.07)'},
      // 噴火の光線（上向き）
      {type:'line',x:0.35,y:0.55,len:300,rot:'-75deg',thick:2,color:'rgba(255,100,0,0.12)'},
      {type:'line',x:0.5,y:0.55,len:280,rot:'-88deg',thick:3,color:'rgba(255,80,0,0.14)'},
      {type:'line',x:0.65,y:0.55,len:300,rot:'-105deg',thick:2,color:'rgba(255,100,0,0.12)'},
      {type:'line',x:0.42,y:0.55,len:260,rot:'-80deg',thick:1,color:'rgba(255,120,0,0.09)'},
      {type:'line',x:0.58,y:0.55,len:260,rot:'-96deg',thick:1,color:'rgba(255,120,0,0.09)'},
      // 飛び散る菱形の岩石
      {type:'rect',cx:0.28,cy:0.35,w:14,h:14,color:'rgba(255,80,0,0.28)',rot:'33deg'},
      {type:'rect',cx:0.72,cy:0.28,w:12,h:12,color:'rgba(255,60,0,0.25)',rot:'-22deg'},
      {type:'rect',cx:0.45,cy:0.22,w:10,h:10,color:'rgba(255,100,0,0.22)',rot:'50deg'},
      {type:'rect',cx:0.62,cy:0.42,w:8,h:8,color:'rgba(255,80,0,0.2)',rot:'-40deg'},
      {type:'e',c:'🌋',x:0.04,y:0.18,s:200,o:0.8},
      {type:'e',c:'🔥',x:0.4,y:0.1,s:40,o:0.75},
      {type:'e',c:'🔥',x:0.52,y:0.06,s:32,o:0.65},
      {type:'e',c:'💥',x:0.32,y:0.06,s:34,o:0.55},
      {type:'e',c:'🦅',x:0.72,y:0.16,s:44,o:0.65},
      {type:'e',c:'🦇',x:0.68,y:0.28,s:36,o:0.6,rot:'-22deg'},
    ],
  },

  // ─── 13: AURORA BOREALIS ── オーロラ ───
  {
    id:13, name:'AURORA', emoji:'🌌', unlockAt:6120, desc:'北極のオーロラ',
    bg:'#000308', grid:'rgba(0,220,160,0.07)', accent:'#00ffaa', floor:'rgba(0,240,180,0.45)',
    scene:[
      {type:'strip',y:0,h:0.65,color:'#000205'},
      {type:'strip',y:0.65,h:0.1,color:'#020810'},
      {type:'strip',y:0.75,h:0.25,color:'#010508'},
      // オーロラのカーテン（縦に揺れる帯）
      {type:'rect',cx:0.08,cy:0.3,w:50,h:SH*0.55,color:'rgba(0,200,120,0.06)'},
      {type:'rect',cx:0.22,cy:0.25,w:60,h:SH*0.6,color:'rgba(80,0,200,0.07)'},
      {type:'rect',cx:0.38,cy:0.28,w:55,h:SH*0.58,color:'rgba(0,220,160,0.06)'},
      {type:'rect',cx:0.55,cy:0.22,w:65,h:SH*0.62,color:'rgba(120,0,220,0.07)'},
      {type:'rect',cx:0.72,cy:0.27,w:50,h:SH*0.56,color:'rgba(0,200,180,0.06)'},
      {type:'rect',cx:0.88,cy:0.24,w:55,h:SH*0.6,color:'rgba(0,220,120,0.06)'},
      // オーロラのリング状
      {type:'ring',cx:0.5,cy:0.0,r:280,thick:30,color:'rgba(0,180,120,0.04)'},
      {type:'ring',cx:0.5,cy:0.0,r:380,thick:25,color:'rgba(80,0,200,0.04)'},
      // 地平線の光の波紋
      {type:'ring',cx:0.5,cy:0.74,r:120,thick:1,color:'rgba(0,220,160,0.15)'},
      {type:'ring',cx:0.5,cy:0.74,r:200,thick:1,color:'rgba(0,200,140,0.1)'},
      // 斜め光線
      {type:'line',x:0.0,y:0.35,len:SW*2,rot:'10deg',thick:1,color:'rgba(0,220,160,0.05)'},
      {type:'line',x:0.0,y:0.55,len:SW*2,rot:'-8deg',thick:1,color:'rgba(80,0,200,0.05)'},
      {type:'e',c:'⭐',x:0.04,y:0.04,s:10,o:0.65},
      {type:'e',c:'⭐',x:0.3,y:0.03,s:8,o:0.6},
      {type:'e',c:'⭐',x:0.6,y:0.03,s:7,o:0.55},
      {type:'e',c:'⭐',x:0.88,y:0.04,s:8,o:0.55},
      {type:'e',c:'🏔️',x:0.24,y:0.44,s:110,o:0.5},
      {type:'e',c:'🏔️',x:0.55,y:0.4,s:130,o:0.45},
      {type:'e',c:'🦌',x:0.6,y:0.6,s:76,o:0.8},
      {type:'e',c:'🐺',x:0.06,y:0.62,s:62,o:0.75},
    ],
  },

  // ─── 14: ROYAL COSMOS ── 究極の王者 ───
  {
    id:14, name:'ROYAL LUX', emoji:'👑', unlockAt:10000, desc:'宇宙の王者',
    bg:'#000000', grid:'rgba(255,220,60,0.09)', accent:'#ffdd44', floor:'rgba(255,220,60,0.55)',
    scene:[
      {type:'glow',cx:0.5,cy:0.5,r:500,color:'rgba(100,60,20,0.08)'},
      {type:'glow',cx:0.08,cy:0.14,r:230,color:'rgba(255,50,150,0.1)'},
      {type:'glow',cx:0.92,cy:0.2,r:210,color:'rgba(0,150,255,0.1)'},
      {type:'glow',cx:0.06,cy:0.72,r:210,color:'rgba(0,255,150,0.1)'},
      {type:'glow',cx:0.94,cy:0.66,r:210,color:'rgba(200,0,255,0.1)'},
      {type:'glow',cx:0.5,cy:0.08,r:190,color:'rgba(255,150,0,0.09)'},
      {type:'glow',cx:0.5,cy:0.92,r:190,color:'rgba(255,0,150,0.09)'},
      // 同心円のリング（宇宙感）
      {type:'ring',cx:0.5,cy:0.5,r:100,thick:1,color:'rgba(255,220,60,0.1)'},
      {type:'ring',cx:0.5,cy:0.5,r:180,thick:1,color:'rgba(255,200,50,0.08)'},
      {type:'ring',cx:0.5,cy:0.5,r:270,thick:1,color:'rgba(255,180,40,0.06)'},
      {type:'ring',cx:0.5,cy:0.5,r:380,thick:1,color:'rgba(255,160,30,0.04)'},
      // 黄金の光線（放射状）
      {type:'line',x:0.5,y:0.5,len:SH,rot:'0deg',thick:1,color:'rgba(255,220,60,0.06)'},
      {type:'line',x:0.5,y:0.5,len:SH,rot:'30deg',thick:1,color:'rgba(255,220,60,0.06)'},
      {type:'line',x:0.5,y:0.5,len:SH,rot:'60deg',thick:1,color:'rgba(255,220,60,0.06)'},
      {type:'line',x:0.5,y:0.5,len:SH,rot:'90deg',thick:1,color:'rgba(255,220,60,0.06)'},
      {type:'line',x:0.5,y:0.5,len:SH,rot:'120deg',thick:1,color:'rgba(255,220,60,0.05)'},
      {type:'line',x:0.5,y:0.5,len:SH,rot:'150deg',thick:1,color:'rgba(255,220,60,0.05)'},
      // 惑星（circle）
      {type:'circle',cx:0.82,cy:0.18,r:40,color:'#445599',glow:'rgba(80,100,200,0.22)',gr:90},
      {type:'circle',cx:0.14,cy:0.28,r:26,color:'#cc4422',glow:'rgba(200,60,30,0.18)',gr:65},
      {type:'circle',cx:0.88,cy:0.58,r:20,color:'#44aa66',glow:'rgba(60,180,100,0.16)',gr:50},
      // 惑星の輪
      {type:'ring',cx:0.82,cy:0.18,r:58,thick:2,color:'rgba(100,130,220,0.3)'},
      {type:'ring',cx:0.82,cy:0.18,r:68,thick:1,color:'rgba(100,130,220,0.15)'},
      // 大きな菱形の宝石
      {type:'rect',cx:0.5,cy:0.48,w:70,h:70,color:'rgba(255,220,60,0.04)',rot:'45deg'},
      {type:'rect',cx:0.5,cy:0.48,w:110,h:110,color:'rgba(255,200,50,0.03)',rot:'45deg'},
      {type:'rect',cx:0.5,cy:0.48,w:160,h:160,color:'rgba(255,180,40,0.02)',rot:'45deg'},
      {type:'e',c:'👑',x:0.3,y:0.0,s:130,o:0.9},
      {type:'e',c:'💎',x:0.06,y:0.1,s:46,o:0.9},
      {type:'e',c:'💎',x:0.76,y:0.36,s:42,o:0.85},
      {type:'e',c:'💎',x:0.44,y:0.48,s:38,o:0.8},
      {type:'e',c:'⭐',x:0.24,y:0.07,s:20,o:0.85},
      {type:'e',c:'⭐',x:0.64,y:0.05,s:18,o:0.8},
      {type:'e',c:'✨',x:0.33,y:0.3,s:32,o:0.85},
      {type:'e',c:'✨',x:0.66,y:0.2,s:30,o:0.8},
      {type:'e',c:'☄️',x:0.58,y:0.5,s:58,o:0.8,rot:'-38deg'},
    ],
  },
];

// ══════════════════════════════════════════════════
// Hooks
// ══════════════════════════════════════════════════
function useStamina() {
  const [stamina, setStamina] = useState(MAX_STAMINA);
  const [nextAt,  setNextAt]  = useState(null);
  const [ttR,     setTTR]     = useState(0);

  const save = (sta, next) =>
    AsyncStorage.multiSet([['stamina', String(sta)], ['staminaNext', next ? String(next) : '']]);

  const load = async () => {
    const v    = await AsyncStorage.multiGet(['stamina', 'staminaNext']);
    let sta    = parseInt(v[0][1] ?? String(MAX_STAMINA));
    let next   = v[1][1] ? parseInt(v[1][1]) : null;
    const now  = Date.now();
    if (sta < MAX_STAMINA && next) {
      while (sta < MAX_STAMINA && now >= next) {
        sta++; next = sta < MAX_STAMINA ? next + STAMINA_MS : null;
      }
    }
    if (sta >= MAX_STAMINA) next = null;
    setStamina(sta); setNextAt(next); await save(sta, next);
  };

  useEffect(() => {
    load();
    const iv = setInterval(() => {
      setNextAt(prev => {
        if (!prev) { setTTR(0); return prev; }
        const d = Math.max(0, prev - Date.now());
        setTTR(Math.ceil(d / 1000));
        if (d <= 0) {
          setStamina(cur => {
            const n = Math.min(cur + 1, MAX_STAMINA);
            const nt = n < MAX_STAMINA ? Date.now() + STAMINA_MS : null;
            save(n, nt); setNextAt(nt); return n;
          });
          return null;
        }
        return prev;
      });
    }, 1000);
    const sub = AppState.addEventListener('change', s => { if (s === 'active') load(); });
    return () => { clearInterval(iv); sub.remove(); };
  }, []);

  const consume = useCallback(async () => {
    setStamina(cur => {
      const n = Math.max(0, cur - 1);
      setNextAt(prev => {
        const t = prev ?? (n < MAX_STAMINA ? Date.now() + STAMINA_MS : null);
        save(n, t); return t;
      });
      return n;
    });
  }, []);

  const recoverFull = useCallback(async () => {
    setStamina(MAX_STAMINA); setNextAt(null); setTTR(0);
    await save(MAX_STAMINA, null);
  }, []);

  return { stamina, ttR, consume, recoverFull };
}

function useCoins() {
  const [coins, setCoins] = useState(0);
  useEffect(() => {
    AsyncStorage.getItem('totalCoins').then(v => v && setCoins(parseInt(v)));
  }, []);
  const addCoins = useCallback(async (amount) => {
    setCoins(cur => {
      const n = cur + amount;
      AsyncStorage.setItem('totalCoins', String(n));
      return n;
    });
  }, []);
  return { coins, addCoins };
}

function useRewardedAd(onEarned, adUnitId) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ADS_ENABLED) return;
    const ad = RewardedAd.createForAdRequest(adUnitId, { requestNonPersonalizedAdsOnly: true });
    ref.current = ad;
    const u1 = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => onEarned());
    const u2 = ad.addAdEventListener('closed', () => ad.load());
    ad.load();
    return () => { u1(); u2(); };
  }, []);
  const show = () => {
    if (!ADS_ENABLED) { onEarned(); return; }
    if (ref.current?.loaded) ref.current.show();
  };
  return { show };
}

// ══════════════════════════════════════════════════
// Helpers
// ══════════════════════════════════════════════════
const fmt = (s) => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;

function StaminaBar({ stamina, ttR }) {
  return (
    <View style={sb.wrap}>
      <Text style={[sb.label,{fontFamily:FONT}]}>STAMINA</Text>
      <View style={sb.row}>
        {Array.from({length:MAX_STAMINA}).map((_,i) => (
          <Text key={i} style={[sb.heart,{opacity:i<stamina?1:0.18}]}>♥</Text>
        ))}
      </View>
      {stamina<MAX_STAMINA&&ttR>0 &&
        <Text style={[sb.timer,{fontFamily:FONT}]}>次の回復 {fmt(ttR)}</Text>}
    </View>
  );
}
const sb = StyleSheet.create({
  wrap: {alignItems:'center',gap:4},
  label:{fontSize:9,letterSpacing:3,color:'rgba(255,255,255,0.35)'},
  row:  {flexDirection:'row',gap:6},
  heart:{fontSize:22,color:'#ff4466'},
  timer:{fontSize:10,letterSpacing:2,color:'rgba(255,255,255,0.4)'},
});

function CoinBadge({ coins }) {
  return (
    <View style={cb.wrap}>
      <Text style={cb.icon}>🪙</Text>
      <Text style={[cb.num,{fontFamily:FONT}]}>{coins.toLocaleString()}</Text>
    </View>
  );
}
const cb = StyleSheet.create({
  wrap:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'rgba(255,204,0,0.1)',borderWidth:1,borderColor:'rgba(255,204,0,0.3)',borderRadius:20,paddingVertical:6,paddingHorizontal:14},
  icon:{fontSize:16},
  num: {fontSize:16,fontWeight:'700',color:'#ffcc00',letterSpacing:2},
});

// ══════════════════════════════════════════════════
// Scene Background  ★ 拡張レンダラー
// 要素タイプ:
//   strip  : y(0-1), h(0-1), color          帯
//   glow   : cx,cy(0-1), r(px), color        ぼかし円
//   circle : cx,cy(0-1), r(px), color        塗り円  [glow,gr=光半径]
//   ring   : cx,cy(0-1), r(px), thick, color リング
//   rect   : cx,cy(0-1), w,h(px), color, rot(deg), o  矩形/菱形
//   line   : x,y(0-1), len(px), rot(deg), color, thick, o  線
//   e      : x,y(0-1), s(px), c(emoji), o, rot              絵文字
// ══════════════════════════════════════════════════
function renderSceneEl(el, i, scaleX, scaleY, W, H) {
  const sx = scaleX ?? 1, sy = scaleY ?? 1;
  switch(el.type) {
    case 'strip':
      return <View key={i} style={{
        position:'absolute', left:0, right:0,
        top:el.y*H, height:Math.max(1,el.h*H),
        backgroundColor:el.color,
      }}/>;

    case 'glow': {
      const r = el.r*sx;
      return <View key={i} style={{
        position:'absolute',
        left:el.cx*W-r, top:el.cy*H-r,
        width:r*2, height:r*2, borderRadius:r,
        backgroundColor:el.color,
      }}/>;
    }

    case 'circle': {
      const r = el.r*sx;
      return (
        <View key={i} pointerEvents="none">
          {el.glow && <View style={{
            position:'absolute',
            left:el.cx*W-el.gr*sx, top:el.cy*H-el.gr*sx,
            width:el.gr*sx*2, height:el.gr*sx*2, borderRadius:el.gr*sx,
            backgroundColor:el.glow,
          }}/>}
          <View style={{
            position:'absolute',
            left:el.cx*W-r, top:el.cy*H-r,
            width:r*2, height:r*2, borderRadius:r,
            backgroundColor:el.color,
          }}/>
        </View>
      );
    }

    case 'ring': {
      const r = el.r*sx, t = (el.thick||4)*sx;
      return <View key={i} style={{
        position:'absolute',
        left:el.cx*W-r, top:el.cy*H-r,
        width:r*2, height:r*2, borderRadius:r,
        borderWidth:t, borderColor:el.color,
        backgroundColor:'transparent', opacity:el.o??1,
      }}/>;
    }

    case 'rect': {
      const w2 = (el.w||40)*sx, h2 = (el.h||el.w||40)*sy;
      return <View key={i} style={{
        position:'absolute',
        left:el.cx*W - w2/2, top:el.cy*H - h2/2,
        width:w2, height:h2,
        backgroundColor:el.color,
        opacity:el.o??1,
        transform:[{rotate:el.rot??'0deg'}],
      }}/>;
    }

    case 'line': {
      const len = el.len*sx, thick = (el.thick||2)*sx;
      return <View key={i} style={{
        position:'absolute',
        left:el.x*W, top:el.y*H - thick/2,
        width:len, height:thick,
        backgroundColor:el.color, opacity:el.o??1,
        transform:[{rotate:el.rot??'0deg'},{translateX:-len/2}],
        transformOrigin:'left center',
      }}/>;
    }

    case 'e':
      return (
        <Text key={i} style={{
          position:'absolute',
          left:el.x*W, top:el.y*H,
          fontSize:el.s*sx,
          opacity:el.o??1,
          transform:el.rot?[{rotate:el.rot}]:[],
        }}>{el.c}</Text>
      );

    default: return null;
  }
}

function SceneBackground({ scene }) {
  if (!scene || scene.length === 0) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {scene.map((el, i) => renderSceneEl(el, i, 1, 1, SW, SH))}
    </View>
  );
}

function ScenePreview({ scene, w, h }) {
  if (!scene || scene.length === 0) return null;
  return (
    <View style={[StyleSheet.absoluteFill,{overflow:'hidden'}]} pointerEvents="none">
      {scene.map((el, i) => renderSceneEl(el, i, w/SW, h/SH, w, h))}
    </View>
  );
}

// ══════════════════════════════════════════════════
// Skin Select Screen
// ══════════════════════════════════════════════════
function SkinSelectScreen({ coins, currentSkinId, onSelect, onBack }) {
  const CARD_W = (SW - 48) / 3;
  return (
    <View style={ss.root}>
      <StatusBar barStyle="light-content" backgroundColor="#050510"/>
      <View style={ss.header}>
        <TouchableOpacity onPress={onBack} style={ss.backBtn}>
          <Text style={[ss.backText,{fontFamily:FONT}]}>← BACK</Text>
        </TouchableOpacity>
        <Text style={[ss.headerTitle,{fontFamily:FONT}]}>SKIN</Text>
        <CoinBadge coins={coins}/>
      </View>
      <ScrollView contentContainerStyle={ss.grid} showsVerticalScrollIndicator={false}>
        {SKINS.map(skin => {
          const owned    = coins >= skin.unlockAt;
          const selected = skin.id === currentSkinId;
          return (
            <TouchableOpacity
              key={skin.id}
              style={[ss.card,{width:CARD_W},
                selected&&{borderColor:skin.accent,borderWidth:2},
                !owned&&{opacity:0.5}]}
              onPress={() => owned && onSelect(skin.id)}
              activeOpacity={owned?0.75:1}
            >
              <View style={[ss.preview,{backgroundColor:skin.bg}]}>
                <ScenePreview scene={skin.scene} w={CARD_W} h={90}/>
                {BLOCK_COLORS.slice(0,3).map((c,i) => (
                  <View key={i} style={[ss.pBlock,{
                    backgroundColor:c.dark, borderColor:c.main,
                    width:CARD_W*0.55-i*8, bottom:4+i*10,
                  }]}/>
                ))}
                {!owned&&<View style={ss.lock}><Text style={ss.lockIcon}>🔒</Text></View>}
                {selected&&(
                  <View style={[ss.selBadge,{backgroundColor:skin.accent}]}>
                    <Text style={[ss.selText,{fontFamily:FONT}]}>ON</Text>
                  </View>
                )}
              </View>
              <View style={[ss.info,{backgroundColor:skin.bg+'cc'}]}>
                <Text style={ss.emoji}>{skin.emoji}</Text>
                <Text style={[ss.name,{fontFamily:FONT}]} numberOfLines={1}>{skin.name}</Text>
                {!owned
                  ? <Text style={[ss.cost,{fontFamily:FONT}]}>🪙{skin.unlockAt.toLocaleString()}</Text>
                  : <Text style={[ss.owned,{fontFamily:FONT,color:skin.accent}]}>OWNED</Text>}
              </View>
            </TouchableOpacity>
          );
        })}
        <View style={{height:40}}/>
      </ScrollView>
    </View>
  );
}
const ss = StyleSheet.create({
  root:       {flex:1,backgroundColor:'#050510'},
  header:     {flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:56,paddingHorizontal:16,paddingBottom:12,borderBottomWidth:1,borderBottomColor:'rgba(255,255,255,0.07)'},
  backBtn:    {padding:8},
  backText:   {fontSize:11,letterSpacing:3,color:'rgba(255,255,255,0.5)'},
  headerTitle:{fontSize:20,fontWeight:'900',letterSpacing:8,color:'#00f5ff',textShadowColor:'#00f5ff',textShadowOffset:{width:0,height:0},textShadowRadius:8},
  grid:       {flexDirection:'row',flexWrap:'wrap',gap:8,padding:16},
  card:       {borderRadius:10,overflow:'hidden',borderWidth:1,borderColor:'rgba(255,255,255,0.1)'},
  preview:    {height:90,alignItems:'center',justifyContent:'flex-end',overflow:'hidden'},
  pBlock:     {position:'absolute',height:10,borderRadius:2,borderWidth:1.5},
  lock:       {...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,0.45)'},
  lockIcon:   {fontSize:22},
  selBadge:   {position:'absolute',top:6,right:6,paddingHorizontal:6,paddingVertical:2,borderRadius:4},
  selText:    {fontSize:9,fontWeight:'900',color:'#000',letterSpacing:1},
  info:       {padding:6,alignItems:'center',gap:2},
  emoji:      {fontSize:18},
  name:       {fontSize:9,fontWeight:'700',letterSpacing:1,color:'rgba(255,255,255,0.8)'},
  cost:       {fontSize:9,color:'#ffcc00',letterSpacing:1},
  owned:      {fontSize:9,letterSpacing:1},
});

// ══════════════════════════════════════════════════
// Title Screen
// ══════════════════════════════════════════════════
function TitleScreen({ onPlay, bestScore, stamina, ttR, onRecoverFull, coins, currentSkinId, onOpenSkins }) {
  const skin   = SKINS.find(s=>s.id===currentSkinId) ?? SKINS[0];
  const pulse  = useRef(new Animated.Value(1)).current;
  const btnS   = useRef(new Animated.Value(1)).current;
  const { show: showStaminaAd } = useRewardedAd(onRecoverFull, AD_STAMINA);

  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulse,{toValue:1.06,duration:1000,useNativeDriver:true}),
      Animated.timing(pulse,{toValue:1,duration:1000,useNativeDriver:true}),
    ])).start();
  }, []);

  const disabled = stamina === 0;

  return (
    <View style={[ti.root,{backgroundColor:skin.bg}]}>
      {Array.from({length:9}).map((_,i)  => <View key={`v${i}`} style={[ti.gv,{left:(i+1)/10*SW,backgroundColor:skin.grid}]}/>)}
      {Array.from({length:14}).map((_,i) => <View key={`h${i}`} style={[ti.gh,{top:(i+1)/15*SH,backgroundColor:skin.grid}]}/>)}

      {/* 背景シーン */}
      <SceneBackground scene={skin.scene}/>

      {/* top row */}
      <View style={ti.topRow}>
        <CoinBadge coins={coins}/>
        <TouchableOpacity style={[ti.skinBtn,{borderColor:skin.accent+'88'}]} onPress={onOpenSkins}>
          <Text style={ti.skinIcon}>{skin.emoji}</Text>
          <Text style={[ti.skinLabel,{fontFamily:FONT,color:skin.accent}]}>SKIN</Text>
        </TouchableOpacity>
      </View>

      {/* title */}
      <Animated.Text style={[ti.title,{fontFamily:FONT,color:skin.accent,textShadowColor:skin.accent,transform:[{scale:pulse}]}]}>
        STACK
      </Animated.Text>

      {/* best */}
      <View style={ti.bestBox}>
        <Text style={[ti.bestLabel,{fontFamily:FONT}]}>BEST SCORE</Text>
        <Text style={[ti.bestNum,{fontFamily:FONT}]}>{bestScore}</Text>
      </View>

      {/* stamina */}
      <StaminaBar stamina={stamina} ttR={ttR}/>

      {/* stamina ad */}
      {disabled && (
        <TouchableOpacity style={ti.adBtn} onPress={showStaminaAd} activeOpacity={0.75}>
          <Text style={ti.adIcon}>📺</Text>
          <View>
            <Text style={[ti.adText,{fontFamily:FONT}]}>広告を見てスタミナ回復</Text>
            <Text style={[ti.adSub,{fontFamily:FONT}]}>{ADS_ENABLED?'WATCH AD':'(テストモード)'} → ♥♥♥♥♥</Text>
          </View>
        </TouchableOpacity>
      )}

      {/* play button */}
      <TouchableOpacity
        disabled={disabled}
        onPressIn={()=>!disabled&&Animated.spring(btnS,{toValue:0.93,useNativeDriver:true}).start()}
        onPressOut={()=>!disabled&&Animated.spring(btnS,{toValue:1,useNativeDriver:true}).start(()=>onPlay())}
        activeOpacity={disabled?1:0.9}
        style={{marginTop:24}}
      >
        <Animated.View style={[ti.playBtn,
          disabled&&ti.playBtnDisabled,
          {borderColor:disabled?'rgba(255,255,255,0.15)':skin.accent,
           backgroundColor:disabled?'rgba(255,255,255,0.03)':`${skin.accent}18`},
          {transform:[{scale:btnS}]}
        ]}>
          <Text style={[ti.playText,{fontFamily:FONT,color:disabled?'rgba(255,255,255,0.25)':skin.accent}]}>
            {disabled ? 'スタミナ不足' : '▶  PLAY'}
          </Text>
        </Animated.View>
      </TouchableOpacity>

      <Text style={[ti.footer,{fontFamily:FONT}]}>1プレイ = ♥ 1消費</Text>
    </View>
  );
}
const ti = StyleSheet.create({
  root:         {flex:1,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  gv:           {position:'absolute',top:0,bottom:0,width:1},
  gh:           {position:'absolute',left:0,right:0,height:1},
  topRow:       {position:'absolute',top:56,left:0,right:0,flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:20},
  skinBtn:      {flexDirection:'row',alignItems:'center',gap:6,borderWidth:1,paddingVertical:6,paddingHorizontal:12,borderRadius:20},
  skinIcon:     {fontSize:16},
  skinLabel:    {fontSize:11,fontWeight:'700',letterSpacing:2},
  title:        {fontSize:56,fontWeight:'900',letterSpacing:14,textShadowOffset:{width:0,height:0},textShadowRadius:22,marginBottom:24},
  bestBox:      {alignItems:'center',backgroundColor:'rgba(255,255,255,0.04)',borderWidth:1,borderColor:'rgba(255,255,255,0.08)',borderRadius:14,paddingVertical:14,paddingHorizontal:48,marginBottom:20,gap:4},
  bestLabel:    {fontSize:9,letterSpacing:4,color:'rgba(255,255,255,0.4)'},
  bestNum:      {fontSize:40,fontWeight:'900',color:'#fff'},
  adBtn:        {flexDirection:'row',alignItems:'center',gap:12,borderWidth:1.5,borderColor:'#ffcc00',backgroundColor:'rgba(255,204,0,0.08)',paddingVertical:12,paddingHorizontal:20,borderRadius:8,marginTop:16},
  adIcon:       {fontSize:24},
  adText:       {fontSize:12,color:'#ffcc00',letterSpacing:1},
  adSub:        {fontSize:9,color:'rgba(255,204,0,0.6)',letterSpacing:1,marginTop:2},
  playBtn:      {paddingVertical:18,paddingHorizontal:64,borderRadius:12,borderWidth:2,alignItems:'center'},
  playBtnDisabled:{},
  playText:     {fontSize:20,fontWeight:'900',letterSpacing:6},
  footer:       {position:'absolute',bottom:32,fontSize:9,letterSpacing:3,color:'rgba(255,255,255,0.18)'},
});

// ══════════════════════════════════════════════════
// Game Over Overlay
// ══════════════════════════════════════════════════
function GameOverOverlay({ score, bonusCoins, skin, stamina, onRetry, onHome }) {
  const baseCoins = calcCoins(score) + (bonusCoins||0);
  const [earnCoins, setEarnCoins] = useState(baseCoins);
  const [boosted,   setBoosted]   = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  const { show: showCoinAd } = useRewardedAd(() => {
    if (!boosted) { setEarnCoins(Math.floor(baseCoins*1.5)); setBoosted(true); }
  }, AD_COIN_BOOST);

  useEffect(()=>{
    Animated.spring(anim,{toValue:1,useNativeDriver:true,tension:60,friction:8}).start();
  },[]);

  return (
    <Animated.View style={[go.overlay,{
      opacity:anim,
      transform:[{scale:anim.interpolate({inputRange:[0,1],outputRange:[0.92,1]})}],
    }]}>
      <Text style={[go.title,{fontFamily:FONT,color:skin.accent,textShadowColor:skin.accent}]}>GAME OVER</Text>
      <Text style={[go.score,{fontFamily:FONT}]}>{score}</Text>

      {/* coins */}
      <View style={go.coinsBox}>
        <Text style={[go.coinsLabel,{fontFamily:FONT}]}>獲得コイン</Text>
        <View style={go.coinsRow}>
          <Text>🪙</Text>
          <Text style={[go.coinsNum,{fontFamily:FONT,color:boosted?'#ffcc00':'#fff'}]}>{earnCoins}</Text>
          {boosted&&<Text style={[go.boost,{fontFamily:FONT}]}>×1.5</Text>}
        </View>
      </View>

      {!boosted&&(
        <TouchableOpacity style={go.adBtn} onPress={showCoinAd}>
          <Text>📺</Text>
          <Text style={[go.adText,{fontFamily:FONT}]}>広告を見てコイン×1.5</Text>
        </TouchableOpacity>
      )}

      <View style={go.btnRow}>
        {stamina>0
          ? <TouchableOpacity style={[go.btn,{borderColor:skin.accent}]} onPress={()=>onRetry(earnCoins)}>
              <Text style={[go.btnText,{fontFamily:FONT,color:skin.accent}]}>RETRY</Text>
            </TouchableOpacity>
          : <View style={[go.btn,{borderColor:'rgba(255,255,255,0.15)'}]}>
              <Text style={[go.btnText,{fontFamily:FONT,color:'rgba(255,255,255,0.25)'}]}>スタミナ不足</Text>
            </View>
        }
        <TouchableOpacity style={[go.btn,{borderColor:'rgba(255,255,255,0.2)'}]} onPress={()=>onHome(earnCoins)}>
          <Text style={[go.btnText,{fontFamily:FONT,color:'rgba(255,255,255,0.6)'}]}>HOME</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}
const go = StyleSheet.create({
  overlay:   {...StyleSheet.absoluteFillObject,backgroundColor:'rgba(0,0,0,0.9)',alignItems:'center',justifyContent:'center',gap:10},
  title:     {fontSize:28,fontWeight:'900',letterSpacing:6,textShadowOffset:{width:0,height:0},textShadowRadius:20},
  score:     {fontSize:72,fontWeight:'900',color:'#fff',marginVertical:4},
  coinsBox:  {alignItems:'center',gap:4,backgroundColor:'rgba(255,204,0,0.08)',borderWidth:1,borderColor:'rgba(255,204,0,0.3)',borderRadius:12,paddingVertical:12,paddingHorizontal:28},
  coinsLabel:{fontSize:9,letterSpacing:3,color:'rgba(255,255,255,0.4)'},
  coinsRow:  {flexDirection:'row',alignItems:'center',gap:8},
  coinsNum:  {fontSize:32,fontWeight:'900'},
  boost:     {fontSize:14,fontWeight:'900',color:'#ffcc00',backgroundColor:'rgba(255,204,0,0.2)',paddingHorizontal:8,paddingVertical:2,borderRadius:6},
  adBtn:     {flexDirection:'row',alignItems:'center',gap:10,borderWidth:1.5,borderColor:'#ffcc00',backgroundColor:'rgba(255,204,0,0.08)',paddingVertical:12,paddingHorizontal:22,borderRadius:8},
  adText:    {fontSize:12,color:'#ffcc00',letterSpacing:2},
  btnRow:    {flexDirection:'row',gap:14,marginTop:8},
  btn:       {borderWidth:1.5,paddingVertical:14,paddingHorizontal:28,borderRadius:4},
  btnText:   {fontSize:13,fontWeight:'700',letterSpacing:4},
});

// ══════════════════════════════════════════════════
// Game Screen  ★ カメラ追従
// ══════════════════════════════════════════════════
function GameScreen({ skinId, stamina, onGameEnd, onRetry, onUpdateBest }) {
  const skin = SKINS.find(s=>s.id===skinId) ?? SKINS[0];

  // ゲームステート（ref でアニメーションループから直接読み書き）
  const gs = useRef({
    blocks:[], moving:null, score:0, combo:0,
    colorIdx:0, phase:'playing', lastTs:0,
    cameraY: 0,    // 現在のカメラオフセット（ピクセル、下方向が正）
  });

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [phase, setPhase] = useState('playing');
  const [, tick]          = useState(0);

  // カメラアニメーション用 Animated.Value
  const cameraAnim  = useRef(new Animated.Value(0)).current;
  const scoreAnim   = useRef(new Animated.Value(1)).current;
  const perfOpacity = useRef(new Animated.Value(0)).current;
  const perfScale   = useRef(new Animated.Value(0.5)).current;
  const raf         = useRef(null);

  const spawnMoving = (blocks, sc, ci) => {
    const idx = (ci+1) % BLOCK_COLORS.length;
    const top = blocks[blocks.length-1];
    const dir = Math.random()<0.5?1:-1;
    return {
      moving:{ x:dir>0?-top.w:SW, y:top.y-BLOCK_H, w:top.w, dir, color:BLOCK_COLORS[idx], speed:getSpeed(sc) },
      idx,
    };
  };

  const init = useCallback(()=>{
    const g = gs.current;
    const ground = {x:(SW-INIT_W)/2, y:BASE_Y-BLOCK_H, w:INIT_W, color:BLOCK_COLORS[0], fresh:false};
    const {moving,idx} = spawnMoving([ground],0,0);
    g.blocks=[ground]; g.moving=moving; g.score=0; g.combo=0; g.bonusCoins=0;
    g.colorIdx=idx; g.cameraY=0;
    cameraAnim.setValue(0);
    setScore(0); setCombo(0);
  },[skin]);

  // カメラを滑らかに追従させる
  const updateCamera = (blockCount) => {
    if (blockCount <= CAM_START) return;
    const targetCamY = (blockCount - CAM_START) * CAM_STEP;
    gs.current.cameraY = targetCamY;
    Animated.spring(cameraAnim, {
      toValue: targetCamY,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  };

  const gameOver = useCallback(async (finalScore, bonusCoins) => {
    const g = gs.current;
    g.phase='gameover'; g.moving=null;
    g.bonusCoins = bonusCoins || 0;
    setPhase('gameover');
    await onUpdateBest(finalScore);
  },[onUpdateBest]);

  const drop = useCallback(()=>{
    const g = gs.current;
    if(g.phase!=='playing'||!g.moving) return;
    const mb=g.moving, top=g.blocks[g.blocks.length-1];
    const ol=Math.max(mb.x,top.x), or=Math.min(mb.x+mb.w,top.x+top.w), ow=or-ol;
    if(ow<=2){ gameOver(g.score, g.bonusCoins||0); return; }

    const isPerfect = Math.abs(ow-top.w)<PERFECT_THR && Math.abs(mb.x-top.x)<PERFECT_THR;
    g.combo = isPerfect ? g.combo+1 : 0;
    if(isPerfect){ g.bonusCoins = (g.bonusCoins||0) + 1; } // パーフェクト毎に+1ボーナス

    if(isPerfect){
      perfOpacity.setValue(1); perfScale.setValue(0.5);
      Animated.parallel([
        Animated.spring(perfScale,{toValue:1,useNativeDriver:true}),
        Animated.sequence([Animated.delay(500),Animated.timing(perfOpacity,{toValue:0,duration:300,useNativeDriver:true})]),
      ]).start();
    }

    const nb = {x:isPerfect?top.x:ol, y:mb.y, w:isPerfect?top.w:ow, color:mb.color, fresh:true};
    g.blocks.push(nb);
    setTimeout(()=>{nb.fresh=false;},200);

    // カメラ追従を更新
    updateCamera(g.blocks.length);

    g.score++;
    setScore(g.score); setCombo(g.combo);
    Animated.sequence([
      Animated.timing(scoreAnim,{toValue:1.4,duration:80,useNativeDriver:true}),
      Animated.timing(scoreAnim,{toValue:1,duration:120,useNativeDriver:true}),
    ]).start();

    const {moving,idx} = spawnMoving(g.blocks,g.score,g.colorIdx);
    g.moving=moving; g.colorIdx=idx;
  },[gameOver]);

  const handleTap = useCallback(()=>{ if(gs.current.phase==='playing') drop(); },[drop]);

  useEffect(()=>{
    init(); gs.current.lastTs = performance.now();
    const loop = ts => {
      const g = gs.current;
      const dt = Math.min((ts-(g.lastTs||ts))/1000, 0.05);
      g.lastTs = ts;
      if(g.phase==='playing'&&g.moving){
        g.moving.x += g.moving.dir * g.moving.speed * dt;
        if(g.moving.x < -g.moving.w){ g.moving.x=-g.moving.w; g.moving.dir=1; }
        if(g.moving.x > SW)          { g.moving.x=SW;          g.moving.dir=-1; }
      }
      tick(n=>n+1);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(raf.current);
  },[]);

  const g = gs.current;

  return (
    <TouchableWithoutFeedback onPress={handleTap}>
      <View style={[gm.root,{backgroundColor:skin.bg}]}>
        <StatusBar barStyle="light-content" backgroundColor={skin.bg}/>

        {/* 背景シーン */}
        <SceneBackground scene={skin.scene}/>

        {/* 固定グリッド */}
        {Array.from({length:9}).map((_,i)  => <View key={`v${i}`} style={[gm.gv,{left:(i+1)/10*SW,backgroundColor:skin.grid}]}/>)}
        {Array.from({length:14}).map((_,i) => <View key={`h${i}`} style={[gm.gh,{top:(i+1)/15*SH,backgroundColor:skin.grid}]}/>)}

        {/* ★ カメラ追従するワールド */}
        <Animated.View style={[gm.world,{transform:[{translateY:cameraAnim}]}]}>

          {/* 床ライン */}
          <View style={[gm.floor,{top:BASE_Y+2,backgroundColor:skin.floor}]}/>

          {/* 積まれたブロック */}
          {g.blocks.map((b,i) => (
            <View key={i} style={[gm.block,{
              left:b.x, top:b.y, width:b.w, height:BLOCK_H,
              backgroundColor:b.color.dark,
              borderColor:b.fresh?b.color.main:'transparent',
              shadowColor:b.color.main, shadowOpacity:b.fresh?0.8:0,
            }]}>
              <View style={[gm.shine,{backgroundColor:b.color.main}]}/>
            </View>
          ))}

          {/* 動くブロック */}
          {g.moving && g.phase==='playing' && (
            <View style={[gm.block,{
              left:g.moving.x, top:g.moving.y, width:g.moving.w, height:BLOCK_H,
              backgroundColor:g.moving.color.dark, borderColor:g.moving.color.main,
              shadowColor:g.moving.color.main, shadowOpacity:0.8,
            }]}>
              <View style={[gm.shine,{backgroundColor:g.moving.color.main}]}/>
            </View>
          )}
        </Animated.View>

        {/* 固定HUD（カメラの外）*/}
        <View style={gm.hud} pointerEvents="none">
          <Text style={[gm.title,{fontFamily:FONT,color:skin.accent,textShadowColor:skin.accent}]}>STACK</Text>
          <Animated.Text style={[gm.scoreNum,{fontFamily:FONT,transform:[{scale:scoreAnim}]}]}>{score}</Animated.Text>
        </View>

        {combo>0 && (
          <Text style={[gm.combo,{fontFamily:FONT}]} pointerEvents="none">
            ✦ PERFECT x{combo} ✦
          </Text>
        )}
        <Animated.Text
          style={[gm.perfect,{fontFamily:FONT,opacity:perfOpacity,transform:[{scale:perfScale}]}]}
          pointerEvents="none"
        >
          PERFECT!
        </Animated.Text>

        {phase==='gameover' && (
          <GameOverOverlay
            score={g.score}
            bonusCoins={g.bonusCoins||0}
            skin={skin}
            stamina={stamina}
            onRetry={onRetry}
            onHome={onGameEnd}
          />
        )}
      </View>
    </TouchableWithoutFeedback>
  );
}
const gm = StyleSheet.create({
  root:     {flex:1,overflow:'hidden'},
  gv:       {position:'absolute',top:0,bottom:0,width:1},
  gh:       {position:'absolute',left:0,right:0,height:1},
  world:    {position:'absolute',top:0,left:0,right:0,bottom:0},
  floor:    {position:'absolute',left:0,right:0,height:1},
  block:    {position:'absolute',borderRadius:2,borderWidth:1.5,shadowRadius:10,shadowOffset:{width:0,height:0},overflow:'hidden'},
  shine:    {position:'absolute',top:0,left:0,right:0,height:5,opacity:0.4},
  hud:      {position:'absolute',top:60,left:0,right:0,flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:24},
  title:    {fontSize:26,fontWeight:'900',letterSpacing:7,textShadowOffset:{width:0,height:0},textShadowRadius:12},
  scoreNum: {fontSize:36,fontWeight:'700',color:'#fff'},
  combo:    {position:'absolute',bottom:60,alignSelf:'center',fontSize:13,letterSpacing:3,color:'#ff8800',textShadowColor:'#ff8800',textShadowOffset:{width:0,height:0},textShadowRadius:10},
  perfect:  {position:'absolute',top:'42%',alignSelf:'center',fontSize:26,fontWeight:'900',letterSpacing:5,color:'#aaff00',textShadowColor:'#aaff00',textShadowOffset:{width:0,height:0},textShadowRadius:20},
});

// ══════════════════════════════════════════════════
// App
// ══════════════════════════════════════════════════
export default function App() {
  const [screen,   setScreen]   = useState('title');
  const [skinId,   setSkinId]   = useState(0);
  const [best,     setBest]     = useState(0);
  const { stamina, ttR, consume, recoverFull } = useStamina();
  const { coins, addCoins }     = useCoins();

  useEffect(()=>{
    AsyncStorage.getItem('stackBest').then(v=>v&&setBest(parseInt(v)));
    AsyncStorage.getItem('currentSkin').then(v=>v&&setSkinId(parseInt(v)));
  },[]);

  const handleSkinSelect = (id) => {
    setSkinId(id);
    AsyncStorage.setItem('currentSkin', String(id));
  };

  const handlePlay = async () => {
    if(stamina<=0) return;
    await consume();
    setScreen('game');
  };

  const handleUpdateBest = async (score) => {
    if(score>best){
      setBest(score);
      await AsyncStorage.setItem('stackBest',String(score));
    }
  };

  const handleGameEnd = async (coinsEarned) => {
    await addCoins(coinsEarned);
    setScreen('title');
  };

  const handleRetry = async (coinsEarned) => {
    await addCoins(coinsEarned);
    if(stamina<=0){ setScreen('title'); return; }
    await consume();
    setScreen('game_'+Date.now()); // key変更で再マウント
  };

  if(screen==='skinSelect'){
    return <SkinSelectScreen coins={coins} currentSkinId={skinId} onSelect={handleSkinSelect} onBack={()=>setScreen('title')}/>;
  }

  if(screen.startsWith('game')){
    return (
      <GameScreen
        key={screen}
        skinId={skinId}
        stamina={stamina}
        onGameEnd={handleGameEnd}
        onRetry={handleRetry}
        onUpdateBest={handleUpdateBest}
      />
    );
  }

  return (
    <>
      <StatusBar barStyle="light-content"/>
      <TitleScreen
        onPlay={handlePlay}
        bestScore={best}
        stamina={stamina}
        ttR={ttR}
        onRecoverFull={recoverFull}
        coins={coins}
        currentSkinId={skinId}
        onOpenSkins={()=>setScreen('skinSelect')}
      />
    </>
  );
}




