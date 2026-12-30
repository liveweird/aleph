// A test file: test and mock packages imported whole.
package shop.wild;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.*;
import org.junit.jupiter.params.*;
import org.junit.jupiter.params.provider.*;
import org.mockito.*;
import org.mockito.junit.jupiter.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrdersTest {
    @Mock
    OrderStore store;

    @InjectMocks
    Orders orders;

    @Captor
    ArgumentCaptor<Long> ids;

    @BeforeEach
    void before() {
        MockitoAnnotations.openMocks(this);
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2})
    @DisplayName("finds")
    void finds(long id) {
        when(store.find(id)).thenReturn(null);
        assertNotNull(orders.one(id, null));
        verify(store).find(ids.capture());
    }

    @Test
    @Disabled
    void one() {
        assertEquals(1, 1);
    }
}
