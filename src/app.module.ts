import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TelegrafModule } from 'nestjs-telegraf';
import { TelegramModule } from './telegram/telegram.module';
import { OpenaiModule } from './openai/openai.module';
import { OpenaiUsageLog } from './openai/entities/openai-usage-log.entity';
import { OpenaiUsageReportConfig } from './openai/entities/openai-usage-report-config.entity';
import { PollModule } from './poll/poll.module';
import { PollConfig } from './poll/entities/poll-config.entity';
import { PollHistory } from './poll/entities/poll-history.entity';
import { FactDayModule } from './fact-day/fact-day.module';
import { FactDayConfig } from './fact-day/entities/fact-day-config.entity';
import { WordReviewModule } from './word-review/word-review.module';
import { WordReviewConfig } from './word-review/entities/word-review-config.entity';
import { WordReviewHistory } from './word-review/entities/word-review-history.entity';
import { WordReviewBatch } from './word-review/entities/word-review-batch.entity';
import { WordReviewItem } from './word-review/entities/word-review-item.entity';
import { WordReviewDecision } from './word-review/entities/word-review-decision.entity';
import { WordReviewVote } from './word-review/entities/word-review-vote.entity';
import { WordReviewCorrectionRequest } from './word-review/entities/word-review-correction-request.entity';
import { CollectedMessage } from './telegram/entities/collected-message.entity';
import { SummaryConfig } from './telegram/entities/summary-config.entity';
import { SummaryReport } from './telegram/entities/summary-report.entity';
import { BotMemory } from './telegram/entities/bot-memory.entity';
import { DictionaryRequest } from './telegram/entities/dictionary-request.entity';
import { BotEvent } from './telegram/entities/bot-event.entity';
import { SpellingSuggestion } from './telegram/entities/spelling-suggestion.entity';
import { Word } from './dictionary/entities/word.entity';
import { WordTranslationHistory } from './dictionary/entities/word-translation-history.entity';
import { WordEditHistory } from './dictionary/entities/word-edit-history.entity';
import configuration from './config/configuration';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('databaseUrl'),
        entities: [
          PollConfig,
          PollHistory,
          FactDayConfig,
          WordReviewConfig,
          WordReviewHistory,
          WordReviewBatch,
          WordReviewItem,
          WordReviewDecision,
          WordReviewVote,
          WordReviewCorrectionRequest,
          CollectedMessage,
          SummaryConfig,
          SummaryReport,
          BotMemory,
          DictionaryRequest,
          BotEvent,
          SpellingSuggestion,
          OpenaiUsageLog,
          OpenaiUsageReportConfig,
          Word,
          WordTranslationHistory,
          WordEditHistory,
        ],
        synchronize: true,
      }),
      inject: [ConfigService],
    }),
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        token: config.get('telegramToken'),
      }),
      inject: [ConfigService],
    }),
    TelegramModule,
    OpenaiModule,
    PollModule,
    FactDayModule,
    WordReviewModule,
  ],
})
export class AppModule {}
