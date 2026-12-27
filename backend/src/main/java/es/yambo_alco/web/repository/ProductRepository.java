package es.yambo_alco.web.repository;

import es.yambo_alco.web.model.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;

public interface ProductRepository extends JpaRepository<Product, String>, JpaSpecificationExecutor<Product> {
    boolean existsByNameAndFamilyProductId(String name, String familyProductId);

    boolean existsByNameAndFamilyProductIsNull(String name);

    List<Product> findByFamilyProductIdOrderByNameAsc(String familyProductId);
}