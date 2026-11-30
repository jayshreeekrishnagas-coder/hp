import { Counter } from '../models/Counter';

export class CounterService {
  /**
   * Generates the next sequential Customer ID atomically.
   * e.g. SKG-10001, SKG-10002...
   */
  static async getNextCustomerId(): Promise<string> {
    const counter = await Counter.findOneAndUpdate(
      { counterName: 'customerId' },
      { $inc: { sequenceValue: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return `SKG-${counter.sequenceValue}`;
  }

  /**
   * Generates a batch of sequential Customer IDs atomically for bulk import.
   */
  static async getNextCustomerIds(count: number): Promise<string[]> {
    if (count <= 0) return [];

    const counter = await Counter.findOneAndUpdate(
      { counterName: 'customerId' },
      { $inc: { sequenceValue: count } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    const endValue = counter.sequenceValue;
    const startValue = endValue - count + 1;

    const ids: string[] = [];
    for (let i = startValue; i <= endValue; i++) {
      ids.push(`SKG-${i}`);
    }

    return ids;
  }
}
