package shop;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

class WiresTest {
    @Autowired
    Alone alone;
    @Autowired
    Hidden hidden;

    WiresTest(@Autowired OnlyOne given, OnlyOne left) {
    }

    @TestConfiguration
    static class Setup {
        @Bean
        Hidden other() {
            return null;
        }
    }
}
