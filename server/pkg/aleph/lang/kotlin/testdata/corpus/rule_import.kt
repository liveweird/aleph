package shop.launched

import com.acme.dsl.launch
import kotlinx.coroutines.*

class Screen {
    fun refresh() {}

    fun go() {
        launch {
            refresh()
        }
    }
}
