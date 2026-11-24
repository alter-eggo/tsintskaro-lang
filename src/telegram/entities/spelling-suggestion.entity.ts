import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

const bigintTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value !== null ? Number(value) : null),
};

export interface SpellingSuggestionItem {
  number: number;
  wordId: number;
  from: string;
  to: string;
  state: 'pending' | 'applied' | 'rejected' | 'skipped';
}

/** Old spellings offered for correction; nothing changes until an editor answers. */
@Entity('spelling_suggestion')
@Index(['chatId', 'threadId', 'status'])
export class SpellingSuggestion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', transformer: bigintTransformer })
  chatId: number;

  @Column({ type: 'int', nullable: true })
  threadId: number | null;

  /** Every Telegram message of the published list; a reply to any selects it. */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  messageIds: number[];

  @Column({ type: 'jsonb' })
  items: SpellingSuggestionItem[];

  @Column({ type: 'varchar', length: 16, default: 'open' })
  status: 'open' | 'closed';

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
