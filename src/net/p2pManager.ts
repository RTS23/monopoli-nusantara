import Peer, { DataConnection } from 'peerjs';
import { GameAction, GameEvent, GameSettings, GameState, PlayerSetupConfig } from '../engine/types';

export interface OnlineLobbyState {
  roomCode: string;
  hostPeerId: string;
  players: PlayerSetupConfig[];
  settings: GameSettings;
  started: boolean;
}

export type NetMessage =
  | { type: 'JOIN_REQUEST'; player: PlayerSetupConfig }
  | { type: 'UPDATE_PLAYER'; player: PlayerSetupConfig }
  | { type: 'LOBBY_SYNC'; lobby: OnlineLobbyState }
  | { type: 'GAME_SYNC'; state: GameState; events: GameEvent[] }
  | { type: 'ACTION_REQUEST'; action: GameAction }
  | { type: 'ERROR_NOTICE'; message: string };

const PEER_PREFIX = 'mnpl-nusantara-v1-';

export function roomCodeToPeerId(roomCode: string): string {
  return `${PEER_PREFIX}${roomCode.trim().toUpperCase()}`;
}

export class P2PManager {
  private peer: Peer | null = null;
  private connections: Map<string, DataConnection> = new Map();
  private hostConn: DataConnection | null = null;
  public role: 'host' | 'guest' | null = null;
  public roomCode = '';
  public myPeerId = '';

  private onMessageCb?: (msg: NetMessage, fromPeerId: string) => void;
  private onPeerDisconnectedCb?: (peerId: string) => void;
  private onStatusCb?: (status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string) => void;

  public setHandlers(handlers: {
    onMessage: (msg: NetMessage, fromPeerId: string) => void;
    onPeerDisconnected: (peerId: string) => void;
    onStatus: (status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string) => void;
  }) {
    this.onMessageCb = handlers.onMessage;
    this.onPeerDisconnectedCb = handlers.onPeerDisconnected;
    this.onStatusCb = handlers.onStatus;
  }

  public async hostRoom(roomCode: string): Promise<string> {
    this.destroy();
    this.role = 'host';
    this.roomCode = roomCode.trim().toUpperCase();
    const peerId = roomCodeToPeerId(this.roomCode);
    this.onStatusCb?.('connecting', 'Membuka ruang permainan P2P...');

    return new Promise((resolve, reject) => {
      const peer = new Peer(peerId, { debug: 0 });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        reject(new Error('Koneksi ke server signaling terlalu lama. Coba lagi.'));
      }, 15000);

      peer.on('open', (id) => {
        window.clearTimeout(timeout);
        this.myPeerId = id;
        this.onStatusCb?.('connected', `Room ${this.roomCode} siap`);
        resolve(id);
      });

      peer.on('connection', (conn) => {
        this.connections.set(conn.peer, conn);
        conn.on('data', (data) => {
          this.onMessageCb?.(data as NetMessage, conn.peer);
        });
        conn.on('close', () => {
          this.connections.delete(conn.peer);
          this.onPeerDisconnectedCb?.(conn.peer);
        });
        conn.on('error', () => {
          this.connections.delete(conn.peer);
          this.onPeerDisconnectedCb?.(conn.peer);
        });
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const message =
          err.type === 'unavailable-id'
            ? 'Kode room sedang dipakai. Coba buat kode baru.'
            : `Kendala koneksi P2P (${err.type}).`;
        this.onStatusCb?.('error', message);
        reject(new Error(message));
      });
    });
  }

  public async joinRoom(roomCode: string, localPlayer: PlayerSetupConfig): Promise<string> {
    this.destroy();
    this.role = 'guest';
    this.roomCode = roomCode.trim().toUpperCase();
    const hostPeerId = roomCodeToPeerId(this.roomCode);
    this.onStatusCb?.('connecting', `Menghubungkan ke Room ${this.roomCode}...`);

    return new Promise((resolve, reject) => {
      const peer = new Peer({ debug: 0 });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        reject(new Error('Tidak dapat terhubung ke Host Room. Pastikan kode benar & Host online.'));
      }, 15000);

      peer.on('open', (id) => {
        this.myPeerId = id;
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          window.clearTimeout(timeout);
          this.onStatusCb?.('connected', `Terhubung ke Room ${this.roomCode}`);
          conn.send({
            type: 'JOIN_REQUEST',
            player: { ...localPlayer, peerId: id },
          } satisfies NetMessage);
          resolve(id);
        });

        conn.on('data', (data) => {
          this.onMessageCb?.(data as NetMessage, hostPeerId);
        });

        conn.on('close', () => {
          this.onStatusCb?.('disconnected', 'Koneksi ke Host terputus.');
          this.onPeerDisconnectedCb?.(hostPeerId);
        });

        conn.on('error', () => {
          window.clearTimeout(timeout);
          this.onStatusCb?.('error', 'Koneksi ke Host bermasalah.');
          reject(new Error('Gagal terhubung ke Host Room.'));
        });
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const msg =
          err.type === 'peer-unavailable'
            ? `Room ${this.roomCode} tidak ditemukan.`
            : `Kendala jaringan P2P (${err.type}).`;
        this.onStatusCb?.('error', msg);
        reject(new Error(msg));
      });
    });
  }

  public broadcast(msg: NetMessage): void {
    if (this.role !== 'host') return;
    for (const conn of this.connections.values()) {
      if (conn.open) {
        conn.send(msg);
      }
    }
  }

  public sendToPeer(peerId: string, msg: NetMessage): void {
    const conn = this.connections.get(peerId);
    if (conn?.open) {
      conn.send(msg);
    }
  }

  public sendToHost(msg: NetMessage): boolean {
    if (this.hostConn?.open) {
      this.hostConn.send(msg);
      return true;
    }
    return false;
  }

  public destroy(): void {
    for (const conn of this.connections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.role = null;
    this.roomCode = '';
    this.myPeerId = '';
  }
}
