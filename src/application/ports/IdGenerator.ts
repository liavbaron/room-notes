export interface IdGenerator {
  /** A new identifier, different from every earlier one. */
  newId(): string;
}
