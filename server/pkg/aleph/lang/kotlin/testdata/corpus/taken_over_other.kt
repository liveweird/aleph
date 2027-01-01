package shop.taken

import shop.taken.Signed as Marked

abstract class SignedOrders : Orders, Marked

abstract class QuietOrders : Orders {
    private fun purge() {}
}
