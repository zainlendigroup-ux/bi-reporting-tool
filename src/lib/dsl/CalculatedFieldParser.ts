import { z } from 'zod';

export const ExpressionSchema = z.object({
  type: z.enum(['operator', 'field', 'literal']),
  value: z.string(),
  operator: z.enum(['+', '-', '*', '/', 'CONCAT']).optional(),
  left: z.any().optional(), // Recursive Expression
  right: z.any().optional(), // Recursive Expression
});

export type Expression = z.infer<typeof ExpressionSchema>;

export class CalculatedFieldParser {
  /**
   * Translates a DSL expression into a native SOQL snippet
   * Example: { type: 'operator', operator: '+', left: { type: 'field', value: 'Amount' }, right: { type: 'literal', value: '10' } }
   * Result: "(Amount + 10)"
   */
  static toSOQL(expr: Expression): string {
    if (expr.type === 'field') return expr.value;
    if (expr.type === 'literal') return expr.value;
    
    if (expr.type === 'operator') {
      const left = this.toSOQL(expr.left);
      const right = this.toSOQL(expr.right);
      
      if (expr.operator === 'CONCAT') {
        return `FORMAT(${left} + ' ' + ${right})`; // SFDC specific concat logic
      }
      
      return `(${left} ${expr.operator} ${right})`;
    }
    
    throw new Error(`Unknown expression type: ${expr.type}`);
  }
}

