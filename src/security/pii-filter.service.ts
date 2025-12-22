import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface PiiPattern {
  name: string;
  pattern: RegExp;
  replacement: string;
}

@Injectable()
export class PiiFilterService {
  private readonly logger = new Logger(PiiFilterService.name);
  private readonly enabled: boolean;

  private readonly patterns: PiiPattern[] = [
    // Email addresses
    {
      name: 'email',
      pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
      replacement: '[EMAIL_REDACTED]',
    },
    // Phone numbers (US format)
    {
      name: 'phone_us',
      pattern: /(\+?1[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/g,
      replacement: '[PHONE_REDACTED]',
    },
    // Social Security Numbers (US)
    {
      name: 'ssn',
      pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
      replacement: '[SSN_REDACTED]',
    },
    // Credit card numbers (basic pattern)
    {
      name: 'credit_card',
      pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
      replacement: '[CARD_REDACTED]',
    },
    // IP addresses
    {
      name: 'ip_address',
      pattern: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
      replacement: '[IP_REDACTED]',
    },
  ];

  constructor(private readonly configService: ConfigService) {
    this.enabled = this.configService.get<boolean>(
      'features.enablePiiFiltering',
      false,
    );
    if (this.enabled) {
      this.logger.log('PII filtering is enabled');
    }
  }

  /**
   * Filter PII from a string
   */
  filterString(text: string): string {
    if (!this.enabled || !text) {
      return text;
    }

    let filtered = text;
    for (const pattern of this.patterns) {
      filtered = filtered.replace(pattern.pattern, pattern.replacement);
    }

    return filtered;
  }

  /**
   * Filter PII from an object recursively
   */
  filterObject<T = any>(obj: T): T {
    if (!this.enabled || !obj) {
      return obj;
    }

    if (typeof obj === 'string') {
      return this.filterString(obj) as any;
    }

    if (Array.isArray(obj)) {
      return obj.map((item) => this.filterObject(item)) as any;
    }

    if (typeof obj === 'object' && obj !== null) {
      const filtered: any = {};
      for (const [key, value] of Object.entries(obj)) {
        filtered[key] = this.filterObject(value);
      }
      return filtered;
    }

    return obj;
  }

  /**
   * Detect if text contains PII
   */
  containsPii(text: string): {
    hasPii: boolean;
    detectedTypes: string[];
  } {
    if (!text) {
      return { hasPii: false, detectedTypes: [] };
    }

    const detectedTypes: string[] = [];

    for (const pattern of this.patterns) {
      if (pattern.pattern.test(text)) {
        detectedTypes.push(pattern.name);
      }
    }

    return {
      hasPii: detectedTypes.length > 0,
      detectedTypes,
    };
  }

  /**
   * Check if PII filtering is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }
}
