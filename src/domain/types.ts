import type { KeymapEventHandler,MarkdownView,Scope,TFile,WorkspaceLeaf } from 'obsidian';
import type { MnemeDeleteModal } from '../ui/delete-modal';

export type NoteMode = 'preview' | 'source';
export type CalendarMode = 'day' | 'month' | 'year';
export interface NoteDate { year: number; month: number; day: number; hour: number; minute: number; second: number; key: string; monthKey: string; yearKey: string; sort: string; }
export interface NoteIdentity { path: string; title?: string; }
export interface Note extends NoteIdentity { title: string; date: NoteDate; snippet: string; image: string; images: string[]; tags: string[]; search: string; }
export interface SaveOperation { leaf: WorkspaceLeaf; view: MarkdownView; file: TFile; path: string; cancelled: boolean; }
export interface ShortcutBinding { scope: Scope; binding: KeymapEventHandler; }
export interface DeleteFlow { file: TFile; path: string; note: NoteIdentity; content: string; stat: { ctime: number; mtime: number; size: number } | null; editors: Map<WorkspaceLeaf, string>; cancelled: boolean; modal: MnemeDeleteModal | null; confirmed: number; deleting: boolean; }
