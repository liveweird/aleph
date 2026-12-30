// A file with a part that cannot be read, where a method of any name may be written.
package shop.made.broken;

import lombok.Data;

@Data
class Broken {
    private String code;

    String getCode( {
        return code;
    }
}
