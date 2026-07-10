<?php
declare(strict_types=1);

/**
 * Poker hand evaluation.
 *
 * Score arrays are plain integer arrays comparable element-by-element via
 * HandEvaluator::compare(). Element 0 is the category:
 *   8=straight flush, 7=four of a kind, 6=full house, 5=flush, 4=straight,
 *   3=three of a kind, 2=two pair, 1=pair, 0=high card
 * followed by category-specific tiebreak ranks (2..14, Ace=14), e.g.:
 *   straight flush: [8, high]                 quads:      [7, quadRank, kicker]
 *   full house:     [6, tripsRank, pairRank]  flush:      [5, k1..k5]
 *   straight:       [4, high]  (wheel = 5)    trips:      [3, tripsRank, k1, k2]
 *   two pair:       [2, hiPair, loPair, k]    pair:       [1, pairRank, k1..k3]
 *   high card:      [0, k1..k5]
 *
 * partialScore() (stud up-card showings, 1..4 cards) uses its own compact
 * category scale (4=quads, 3=trips, 2=two pair, 1=pair, 0=high card) and must
 * only ever be compared against other partial scores.
 */
class HandEvaluator
{
    const HIGH_CARD      = 0;
    const PAIR           = 1;
    const TWO_PAIR       = 2;
    const TRIPS          = 3;
    const STRAIGHT       = 4;
    const FLUSH          = 5;
    const FULL_HOUSE     = 6;
    const QUADS          = 7;
    const STRAIGHT_FLUSH = 8;

    /** @var array<string,int> */
    private static $RANK_VALUES = array(
        '2' => 2, '3' => 3, '4' => 4, '5' => 5, '6' => 6, '7' => 7, '8' => 8,
        '9' => 9, 'T' => 10, 'J' => 11, 'Q' => 12, 'K' => 13, 'A' => 14,
    );

    /** @var array<int,string> */
    private static $RANK_WORDS = array(
        2 => 'Two', 3 => 'Three', 4 => 'Four', 5 => 'Five', 6 => 'Six',
        7 => 'Seven', 8 => 'Eight', 9 => 'Nine', 10 => 'Ten', 11 => 'Jack',
        12 => 'Queen', 13 => 'King', 14 => 'Ace',
    );

    /** @var array<int,string> */
    private static $RANK_PLURALS = array(
        2 => 'Twos', 3 => 'Threes', 4 => 'Fours', 5 => 'Fives', 6 => 'Sixes',
        7 => 'Sevens', 8 => 'Eights', 9 => 'Nines', 10 => 'Tens', 11 => 'Jacks',
        12 => 'Queens', 13 => 'Kings', 14 => 'Aces',
    );

    /**
     * Evaluate exactly 5 cards into a comparable score array (see class doc).
     * Handles the wheel (A-2-3-4-5) as a 5-high straight; no wrap-around
     * straights (Q-K-A-2-3 is high card).
     *
     * @param string[] $cards exactly 5 card codes
     * @return int[] score array
     * @throws InvalidArgumentException on wrong count, malformed or duplicate cards
     */
    public static function evaluate5(array $cards): array
    {
        if (count($cards) !== 5) {
            throw new InvalidArgumentException('evaluate5() requires exactly 5 cards, got ' . count($cards) . '.');
        }
        $rv = self::$RANK_VALUES;

        $counts = array();       // rank value => count
        $seen = array();         // duplicate detection
        $isFlush = true;
        $firstSuit = null;

        foreach ($cards as $card) {
            if (!is_string($card) || strlen($card) !== 2 || !isset($rv[$card[0]])) {
                throw new InvalidArgumentException('Invalid card code: ' . var_export($card, true));
            }
            $s = $card[1];
            if ($s !== 's' && $s !== 'h' && $s !== 'd' && $s !== 'c') {
                throw new InvalidArgumentException('Invalid card code: ' . var_export($card, true));
            }
            if (isset($seen[$card])) {
                throw new InvalidArgumentException('Duplicate card: ' . $card);
            }
            $seen[$card] = true;

            $r = $rv[$card[0]];
            if (isset($counts[$r])) {
                $counts[$r]++;
            } else {
                $counts[$r] = 1;
            }
            if ($firstSuit === null) {
                $firstSuit = $s;
            } elseif ($s !== $firstSuit) {
                $isFlush = false;
            }
        }

        $distinct = count($counts);

        if ($distinct === 5) {
            // No pairs: straight / flush / straight flush / high card.
            $ranks = array_keys($counts);
            rsort($ranks);
            $straightHigh = 0;
            if ($ranks[0] - $ranks[4] === 4) {
                $straightHigh = $ranks[0];
            } elseif ($ranks[0] === 14 && $ranks[1] === 5 && $ranks[4] === 2) {
                // A,5,4,3,2 — the wheel: a FIVE-high straight, not ace-high.
                $straightHigh = 5;
            }
            if ($straightHigh > 0) {
                return $isFlush
                    ? array(self::STRAIGHT_FLUSH, $straightHigh)
                    : array(self::STRAIGHT, $straightHigh);
            }
            if ($isFlush) {
                return array(self::FLUSH, $ranks[0], $ranks[1], $ranks[2], $ranks[3], $ranks[4]);
            }
            return array(self::HIGH_CARD, $ranks[0], $ranks[1], $ranks[2], $ranks[3], $ranks[4]);
        }

        // Paired hands. Encode each rank group as count*16 + rank so a single
        // integer rsort() orders groups by count desc, then rank desc.
        $keys = array();
        foreach ($counts as $r => $n) {
            $keys[] = $n * 16 + $r;
        }
        rsort($keys);
        $topCount = $keys[0] >> 4;

        if ($distinct === 4) {
            // One pair + 3 kickers.
            return array(self::PAIR, $keys[0] & 15, $keys[1] & 15, $keys[2] & 15, $keys[3] & 15);
        }
        if ($distinct === 3) {
            if ($topCount === 3) {
                // Trips + 2 kickers.
                return array(self::TRIPS, $keys[0] & 15, $keys[1] & 15, $keys[2] & 15);
            }
            // Two pair + kicker.
            return array(self::TWO_PAIR, $keys[0] & 15, $keys[1] & 15, $keys[2] & 15);
        }
        // $distinct === 2: quads+kicker or full house.
        if ($topCount === 4) {
            return array(self::QUADS, $keys[0] & 15, $keys[1] & 15);
        }
        return array(self::FULL_HOUSE, $keys[0] & 15, $keys[1] & 15);
    }

    /**
     * Best 5-card hand from 5..7 cards.
     *
     * @param string[] $cards 5..7 card codes
     * @return array ['score' => int[], 'cards' => string[] the winning 5 (display order), 'name' => string]
     * @throws InvalidArgumentException on bad input
     */
    public static function best(array $cards): array
    {
        $cards = array_values($cards);
        $n = count($cards);
        if ($n < 5 || $n > 7) {
            throw new InvalidArgumentException('best() requires 5 to 7 cards, got ' . $n . '.');
        }

        if ($n === 5) {
            $bestScore = self::evaluate5($cards);
            $bestCards = $cards;
        } else {
            $bestScore = null;
            $bestCards = null;
            foreach (self::combos5($n) as $idx) {
                $five = array(
                    $cards[$idx[0]], $cards[$idx[1]], $cards[$idx[2]],
                    $cards[$idx[3]], $cards[$idx[4]],
                );
                $score = self::evaluate5($five);
                if ($bestScore === null || self::compare($score, $bestScore) > 0) {
                    $bestScore = $score;
                    $bestCards = $five;
                }
            }
        }

        return array(
            'score' => $bestScore,
            'cards' => self::displayOrder($bestCards, $bestScore),
            'name'  => self::name($bestScore),
        );
    }

    /**
     * Compare two score arrays element by element.
     *
     * @return int -1 if $a < $b, 0 if equal, 1 if $a > $b
     */
    public static function compare(array $a, array $b): int
    {
        $na = count($a);
        $nb = count($b);
        $n = $na < $nb ? $na : $nb;
        for ($i = 0; $i < $n; $i++) {
            if ($a[$i] !== $b[$i]) {
                return $a[$i] < $b[$i] ? -1 : 1;
            }
        }
        if ($na === $nb) {
            return 0;
        }
        return $na < $nb ? -1 : 1;
    }

    /**
     * Human-readable name for an evaluate5() score, e.g.
     * "Royal Flush", "Straight Flush, Nine High", "Four of a Kind, Queens",
     * "Full House, Kings over Twos", "Flush, Ace High", "Straight, Ten High",
     * "Three of a Kind, Sevens", "Two Pair, Aces and Threes", "Pair of Jacks",
     * "Ace High".
     *
     * @param int[] $score score array from evaluate5()/best()
     * @throws InvalidArgumentException on a malformed score array
     */
    public static function name(array $score): string
    {
        if (count($score) < 2 || !isset($score[0], $score[1])) {
            throw new InvalidArgumentException('Malformed score array.');
        }
        $cat = $score[0];
        $words = self::$RANK_WORDS;
        $plurals = self::$RANK_PLURALS;
        if (!isset($words[$score[1]])) {
            throw new InvalidArgumentException('Malformed score array (bad rank).');
        }

        switch ($cat) {
            case self::STRAIGHT_FLUSH:
                if ($score[1] === 14) {
                    return 'Royal Flush';
                }
                return 'Straight Flush, ' . $words[$score[1]] . ' High';
            case self::QUADS:
                return 'Four of a Kind, ' . $plurals[$score[1]];
            case self::FULL_HOUSE:
                if (!isset($score[2], $plurals[$score[2]])) {
                    throw new InvalidArgumentException('Malformed full house score.');
                }
                return 'Full House, ' . $plurals[$score[1]] . ' over ' . $plurals[$score[2]];
            case self::FLUSH:
                return 'Flush, ' . $words[$score[1]] . ' High';
            case self::STRAIGHT:
                return 'Straight, ' . $words[$score[1]] . ' High';
            case self::TRIPS:
                return 'Three of a Kind, ' . $plurals[$score[1]];
            case self::TWO_PAIR:
                if (!isset($score[2], $plurals[$score[2]])) {
                    throw new InvalidArgumentException('Malformed two pair score.');
                }
                return 'Two Pair, ' . $plurals[$score[1]] . ' and ' . $plurals[$score[2]];
            case self::PAIR:
                return 'Pair of ' . $plurals[$score[1]];
            case self::HIGH_CARD:
                return $words[$score[1]] . ' High';
            default:
                throw new InvalidArgumentException('Unknown hand category: ' . var_export($cat, true));
        }
    }

    /**
     * Partial-hand comparison for stud up-cards (1..4 cards).
     * Only made hands count — no straights or flushes:
     * quads(4) > trips(3) > two pair(2) > pair(1) > high card(0),
     * followed by group ranks (count desc, rank desc) then kickers desc.
     * Compare results with HandEvaluator::compare(). NOT comparable with
     * evaluate5() scores.
     *
     * @param string[] $cards 1..4 card codes
     * @return int[] comparable score array; higher = better showing
     * @throws InvalidArgumentException on bad input
     */
    public static function partialScore(array $cards): array
    {
        $n = count($cards);
        if ($n < 1 || $n > 4) {
            throw new InvalidArgumentException('partialScore() requires 1 to 4 cards, got ' . $n . '.');
        }
        $rv = self::$RANK_VALUES;
        $counts = array();
        $seen = array();
        foreach ($cards as $card) {
            if (!is_string($card) || strlen($card) !== 2 || !isset($rv[$card[0]])) {
                throw new InvalidArgumentException('Invalid card code: ' . var_export($card, true));
            }
            $s = $card[1];
            if ($s !== 's' && $s !== 'h' && $s !== 'd' && $s !== 'c') {
                throw new InvalidArgumentException('Invalid card code: ' . var_export($card, true));
            }
            if (isset($seen[$card])) {
                throw new InvalidArgumentException('Duplicate card: ' . $card);
            }
            $seen[$card] = true;
            $r = $rv[$card[0]];
            if (isset($counts[$r])) {
                $counts[$r]++;
            } else {
                $counts[$r] = 1;
            }
        }

        $keys = array();
        $pairGroups = 0;
        $topCount = 1;
        foreach ($counts as $r => $c) {
            $keys[] = $c * 16 + $r;
            if ($c >= 2) {
                $pairGroups++;
            }
            if ($c > $topCount) {
                $topCount = $c;
            }
        }
        rsort($keys);

        if ($topCount === 4) {
            $cat = 4;
        } elseif ($topCount === 3) {
            $cat = 3;
        } elseif ($topCount === 2) {
            $cat = $pairGroups >= 2 ? 2 : 1;
        } else {
            $cat = 0;
        }

        $out = array($cat);
        foreach ($keys as $k) {
            $out[] = $k & 15;
        }
        return $out;
    }

    /**
     * All 5-element index combinations for $n items (5..7). Cached.
     *
     * @return int[][]
     */
    private static function combos5(int $n): array
    {
        static $cache = array();
        if (isset($cache[$n])) {
            return $cache[$n];
        }
        $result = array();
        for ($a = 0; $a <= $n - 5; $a++) {
            for ($b = $a + 1; $b <= $n - 4; $b++) {
                for ($c = $b + 1; $c <= $n - 3; $c++) {
                    for ($d = $c + 1; $d <= $n - 2; $d++) {
                        for ($e = $d + 1; $e <= $n - 1; $e++) {
                            $result[] = array($a, $b, $c, $d, $e);
                        }
                    }
                }
            }
        }
        $cache[$n] = $result;
        return $result;
    }

    /**
     * Order the winning 5 cards for display: straights high-to-low (wheel ace
     * shown last), grouped hands with groups first (count desc, then rank desc).
     *
     * @param string[] $five
     * @param int[]    $score
     * @return string[]
     */
    private static function displayOrder(array $five, array $score): array
    {
        $rv = self::$RANK_VALUES;
        $cat = $score[0];

        if ($cat === self::STRAIGHT || $cat === self::STRAIGHT_FLUSH) {
            usort($five, function ($x, $y) use ($rv) {
                return $rv[$y[0]] - $rv[$x[0]];
            });
            if ($score[1] === 5 && $rv[$five[0][0]] === 14) {
                // Wheel: show 5-4-3-2-A.
                $ace = array_shift($five);
                $five[] = $ace;
            }
            return $five;
        }

        $counts = array();
        foreach ($five as $card) {
            $r = $rv[$card[0]];
            $counts[$r] = isset($counts[$r]) ? $counts[$r] + 1 : 1;
        }
        usort($five, function ($x, $y) use ($rv, $counts) {
            $rx = $rv[$x[0]];
            $ry = $rv[$y[0]];
            if ($counts[$rx] !== $counts[$ry]) {
                return $counts[$ry] - $counts[$rx];
            }
            return $ry - $rx;
        });
        return $five;
    }
}
