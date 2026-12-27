package shop.app

// Counted by hand: cognitive 7, cyclomatic 6, depth 2, nothing inside a passed function.
fun discount(items: IntArray, member: Boolean): Int {
    var total = 0
    for (price in items) { // loop, level 0: 1
        if (price > 100 && member) { // branch, level 1: 2; run of &&: 1
            total += 10
        } else if (price > 50) { // further condition: 1
            total += 5
        } else { // otherwise: 1
            total += 1
        }
    }
    return when { // switch, level 0: 1
        total > 20 -> 20 // case: cyclomatic only
        else -> total
    }
}

// Adds no point: a constructor, which has no percentile, and functions without a branch.
class Till {
    private var cash: Int
    private var stamps: Int

    constructor(float: Int) {
        cash = float
        stamps = 0
    }

    fun pay(amount: Int) {
        cash = cash + amount
    }

    fun balance(): Int = cash

    fun stamp() {
        stamps = stamps + 1
    }

    fun stampCount(): Int = stamps
}
