// The declarations of signatures.java under another layout, with comments.
package shop;

import java.util.List;
import java.util.Map;

class Signatures
<
    K,
    V extends Number
        & Comparable< V >
>
{
    int [] ids; // the ids
    int rows [] [];

    Signatures ( ) { }

    <T> Signatures ( T seed /* the seed */ , K key ) { }

    void send ( String text ) { }

    void send
    (
        String text,
        int times
    )
    { }

    void send ( String
        ... texts ) { }

    int sum ( int [ ] values ) { return 0; }

    int sum ( int first , int more [ ] ) { return 0; }

    int [ ] ends ( ) [ ] { return null; }

    < T extends Comparable < T > > T largest ( List < ? /* any */ extends T > all ) { return null; }

    void take (
        final String path,
        java.util.List< String > all,
        Map< K , ? super V > into ) { }

    void receive ( int count ) { }

    Map . Entry < K , V > [ ] entries ( Class < ? > ... kinds ) throws Exception { return null; }
}
