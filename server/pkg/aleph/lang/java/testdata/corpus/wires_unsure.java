package shop;

import org.acme.beans.*;
import org.springframework.beans.factory.annotation.Autowired;

interface Parcel {}

@Component
class Sent implements Parcel {}

@Service
class Own implements Parcel {
    @interface Service {
    }
}

class Post {
    @Autowired
    Parcel parcel;
}

@interface Service {
}
