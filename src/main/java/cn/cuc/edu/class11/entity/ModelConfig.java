package cn.cuc.edu.class11.entity;

import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.GeneratedValue;
import javax.persistence.GenerationType;
import javax.persistence.Id;
import javax.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Entity
@Table(name = "model_config")
@NoArgsConstructor
@AllArgsConstructor
public class ModelConfig {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String userId;

    @Column(nullable = false, length = 1024)
    private String baseUrl;

    @Column(nullable = false, length = 2048)
    private String apiKey;

    @Column(nullable = false, length = 128)
    private String model;
}