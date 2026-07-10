<?php
declare(strict_types=1);

/**
 * Card primitives.
 *
 * A card is a 2-character string: rank + suit.
 * Ranks: 2 3 4 5 6 7 8 9 T J Q K A   (rank values 2..14, Ace = 14)
 * Suits: s h d c
 * Examples: "As", "Td", "2c". A deck is an array of 52 such strings.
 */
class Cards
{
    const RANK_CHARS = array('2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A');
    const SUIT_CHARS = array('s', 'h', 'd', 'c');

    /** @var array<string,int> rank char => numeric value */
    private static $RANK_VALUES = array(
        '2' => 2, '3' => 3, '4' => 4, '5' => 5, '6' => 6, '7' => 7, '8' => 8,
        '9' => 9, 'T' => 10, 'J' => 11, 'Q' => 12, 'K' => 13, 'A' => 14,
    );

    /** @var array<string,int> suit char => bring-in tiebreak order (clubs lowest) */
    private static $SUIT_ORDER = array('c' => 0, 'd' => 1, 'h' => 2, 's' => 3);

    /**
     * Full 52-card deck, unshuffled.
     *
     * @return string[] 52 card codes
     */
    public static function deck(): array
    {
        $deck = array();
        foreach (self::SUIT_CHARS as $suit) {
            foreach (self::RANK_CHARS as $rank) {
                $deck[] = $rank . $suit;
            }
        }
        return $deck;
    }

    /**
     * Shuffled 52-card deck using a random_int-based Fisher-Yates shuffle
     * (cryptographically secure source, unbiased).
     *
     * @return string[] 52 card codes
     */
    public static function shuffled(): array
    {
        $deck = self::deck();
        for ($i = count($deck) - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            if ($j !== $i) {
                $tmp = $deck[$i];
                $deck[$i] = $deck[$j];
                $deck[$j] = $tmp;
            }
        }
        return $deck;
    }

    /**
     * Numeric rank of a card: 2..14 (Ace = 14).
     *
     * @throws InvalidArgumentException on a malformed card code
     */
    public static function rank(string $card): int
    {
        self::validate($card);
        return self::$RANK_VALUES[$card[0]];
    }

    /**
     * Suit character of a card: 's', 'h', 'd' or 'c'.
     *
     * @throws InvalidArgumentException on a malformed card code
     */
    public static function suit(string $card): string
    {
        self::validate($card);
        return $card[1];
    }

    /**
     * Suit tiebreak order for the stud bring-in: c=0, d=1, h=2, s=3.
     * (Lowest suit brings in on tied low ranks.)
     *
     * @throws InvalidArgumentException on a malformed card code
     */
    public static function suitOrder(string $card): int
    {
        self::validate($card);
        return self::$SUIT_ORDER[$card[1]];
    }

    /**
     * @throws InvalidArgumentException when $card is not a valid 2-char code
     */
    private static function validate(string $card): void
    {
        if (strlen($card) !== 2
            || !isset(self::$RANK_VALUES[$card[0]])
            || !isset(self::$SUIT_ORDER[$card[1]])
        ) {
            throw new InvalidArgumentException('Invalid card code: ' . var_export($card, true));
        }
    }
}
